from flask import Flask, render_template, request, redirect, url_for
import os
import json
import subprocess
import datetime

app = Flask(__name__)
app.jinja_env.cache = {}  # Force Jinja2 to reload templates every time

CONFIG_FILE = "config/hosts.txt"
PROJECT_FILE = "config/projects.json"
CHECK_SCRIPT = "scripts/check_ssl.py"
DATA_FILE = "data/expiry_data.json"

# Create necessary directories
os.makedirs("config", exist_ok=True)
os.makedirs("data", exist_ok=True)
os.makedirs("scripts", exist_ok=True)
os.makedirs("static", exist_ok=True)

# ------------------------
# Helper Functions
# ------------------------
def read_projects():
    """Read projects from JSON file"""
    if not os.path.exists(PROJECT_FILE):
        return []
    try:
        with open(PROJECT_FILE, "r") as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError):
        return []

def save_projects(projects):
    """Save projects to JSON file"""
    try:
        with open(PROJECT_FILE, "w") as f:
            json.dump(projects, f, indent=4)
    except IOError as e:
        print(f"[ERROR] Failed to save projects: {e}")

def read_data():
    """Read SSL data from JSON file"""
    if not os.path.exists(DATA_FILE):
        return []
    try:
        with open(DATA_FILE, "r") as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError):
        return []

def save_data(data):
    """Save SSL data to JSON file"""
    try:
        with open(DATA_FILE, "w") as f:
            json.dump(data, f, indent=4)
    except IOError as e:
        print(f"[ERROR] Failed to save data: {e}")

def check_single_domain(domain):
    """Check SSL certificate for a single domain"""
    try:
        result = subprocess.check_output(
            ["python3", CHECK_SCRIPT, domain],
            text=True,
            stderr=subprocess.PIPE,
            timeout=30
        )
        parsed = json.loads(result)
        if parsed and len(parsed) > 0:
            return parsed[0]
        return None
    except Exception as e:
        print(f"[ERROR] Failed to check domain {domain}: {e}")
        return None

# ------------------------
# Routes
# ------------------------
@app.route("/")
def dashboard():
    """Main dashboard route"""
    data = read_data()
    projects = read_projects()
    selected_project = request.args.get("project")

    # Filter by project if selected
    if selected_project:
        data = [d for d in data if d.get("project") == selected_project]

    # Calculate summary statistics
    total_domains = len(data)
    warning_7 = sum(1 for d in data if d.get("days_left") is not None and 0 < d["days_left"] <= 7)
    critical_30 = sum(1 for d in data if d.get("days_left") is not None and d["days_left"] <= 30)

    # Sort data by days left (ascending)
    data.sort(key=lambda x: x.get("days_left") if x.get("days_left") is not None else 9999)

    return render_template(
        "dashboard.html",
        results=data,
        projects=projects,
        selected_project=selected_project,
        total_domains=total_domains,
        warning_7=warning_7,
        critical_30=critical_30
    )

@app.route("/add_domain", methods=["POST"])
def add_domain():
    """Add a new domain to monitor"""
    domain = request.form.get("domain", "").strip()
    project = request.form.get("project", "").strip()

    if not domain:
        print("[WARN] No domain provided")
        return redirect(url_for("dashboard"))

    data = read_data()
    
    # Check if domain already exists
    if any(d.get("domain") == domain for d in data):
        print(f"[WARN] Domain already exists: {domain}")
        return redirect(url_for("dashboard"))

    # Run SSL check script
    domain_data = check_single_domain(domain)
    if domain_data:
        domain_data["project"] = project
        data.append(domain_data)
        save_data(data)
        print(f"[INFO] Added domain: {domain} under project: {project}")
    else:
        print(f"[ERROR] No data returned for domain: {domain}")

    return redirect(url_for("dashboard"))

@app.route("/delete_domain", methods=["POST"])
def delete_domain():
    """Delete a domain from monitoring"""
    domain = request.form.get("domain", "").strip()
    
    if not domain:
        return redirect(url_for("dashboard"))
    
    data = read_data()
    original_count = len(data)
    data = [d for d in data if d.get("domain") != domain]
    
    if len(data) < original_count:
        save_data(data)
        print(f"[INFO] Deleted domain: {domain}")
    else:
        print(f"[WARN] Domain not found: {domain}")
    
    return redirect(url_for("dashboard"))

@app.route("/edit_domain", methods=["POST"])
def edit_domain():
    """Edit an existing domain"""
    old_domain = request.form.get("old_domain", "").strip()
    new_domain = request.form.get("new_domain", "").strip()
    project = request.form.get("project", "").strip()

    if not old_domain:
        return redirect(url_for("dashboard"))

    data = read_data()
    domain_found = False
    
    for d in data:
        if d.get("domain") == old_domain:
            domain_found = True
            
            # Update project
            d["project"] = project
            
            # If domain changed, fetch new SSL data
            if new_domain and new_domain != old_domain:
                d["domain"] = new_domain
                new_data = check_single_domain(new_domain)
                if new_data:
                    d.update(new_data)
                    d["project"] = project  # Preserve project after update
                    print(f"[INFO] Updated domain: {old_domain} -> {new_domain}")
            else:
                print(f"[INFO] Updated project for domain: {old_domain}")
            break
    
    if domain_found:
        save_data(data)
    else:
        print(f"[WARN] Domain not found for edit: {old_domain}")
    
    return redirect(url_for("dashboard"))

@app.route("/add_project", methods=["POST"])
def add_project():
    """Add a new project"""
    project = request.form.get("project", "").strip()
    
    if not project:
        print("[WARN] No project name provided")
        return redirect(url_for("dashboard"))
    
    projects = read_projects()
    
    if project not in projects:
        projects.append(project)
        save_projects(projects)
        print(f"[INFO] Added project: {project}")
    else:
        print(f"[WARN] Project already exists: {project}")
    
    return redirect(url_for("dashboard"))

@app.route("/bulk_add_domains", methods=["POST"])
def bulk_add_domains():
    """Bulk add domains"""
    domains_str = request.form.get("domains", "").strip()
    project = request.form.get("project", "").strip()
    
    if not domains_str or not project:
        print("[WARN] Missing domains or project")
        return redirect(url_for("dashboard"))
    
    domains = [d.strip() for d in domains_str.split(',') if d.strip()]
    data = read_data()
    
    added_count = 0
    for domain in domains:
        # Check if domain already exists
        if any(d.get("domain") == domain for d in data):
            print(f"[WARN] Domain already exists: {domain}")
            continue
        
        # Check SSL certificate
        domain_data = check_single_domain(domain)
        if domain_data:
            domain_data["project"] = project
            data.append(domain_data)
            added_count += 1
            print(f"[INFO] Added domain: {domain}")
    
    if added_count > 0:
        save_data(data)
        print(f"[INFO] Bulk added {added_count} domains")
    
    return redirect(url_for("dashboard"))

@app.route("/refresh_all")
def refresh_all():
    """Refresh all domain certificates"""
    data = read_data()
    
    for domain_data in data:
        domain = domain_data.get("domain")
        if domain:
            new_data = check_single_domain(domain)
            if new_data:
                # Preserve project
                project = domain_data.get("project")
                domain_data.update(new_data)
                domain_data["project"] = project
                print(f"[INFO] Refreshed: {domain}")
    
    save_data(data)
    print("[INFO] All domains refreshed")
    return redirect(url_for("dashboard"))

@app.route("/refresh_domain")
def refresh_domain():
    """Refresh a single domain"""
    domain = request.args.get("domain", "").strip()
    
    if not domain:
        return redirect(url_for("dashboard"))
    
    data = read_data()
    
    for domain_data in data:
        if domain_data.get("domain") == domain:
            new_data = check_single_domain(domain)
            if new_data:
                # Preserve project
                project = domain_data.get("project")
                domain_data.update(new_data)
                domain_data["project"] = project
                print(f"[INFO] Refreshed: {domain}")
                break
    
    save_data(data)
    return redirect(url_for("dashboard"))

@app.route("/delete_expired")
def delete_expired():
    """Delete all expired certificates"""
    data = read_data()
    original_count = len(data)
    
    data = [d for d in data if d.get("days_left") is None or d["days_left"] > 0]
    
    deleted_count = original_count - len(data)
    if deleted_count > 0:
        save_data(data)
        print(f"[INFO] Deleted {deleted_count} expired domains")
    
    return redirect(url_for("dashboard"))

# ------------------------
# Run Application
# ------------------------
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)