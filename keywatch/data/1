import boto3
import json
import os
from datetime import datetime

# ========== CONFIG ==========
SENDER = "mannanshariff211@gmail.com"
RECIPIENT = "mannanshariff72@gmail.com"
AWS_REGION = "us-east-1"
DATA_FILE = "data/expiry_data.json"
ALERT_LOG_FILE = "data/alert_log.json"

# Alert thresholds (in days)
ALERT_30_DAYS = 30
ALERT_10_DAYS = 10
# ============================

# SES client
ses = boto3.client("ses", region_name=AWS_REGION)

def read_data():
    """Read SSL expiry data"""
    if not os.path.exists(DATA_FILE):
        print("[ERROR] Data file not found!")
        return []
    try:
        with open(DATA_FILE, "r") as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError):
        return []

def read_alert_log():
    """Read alert log to track sent emails"""
    if not os.path.exists(ALERT_LOG_FILE):
        return {}
    try:
        with open(ALERT_LOG_FILE, "r") as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError):
        return {}

def save_alert_log(log):
    """Save alert log"""
    try:
        with open(ALERT_LOG_FILE, "w") as f:
            json.dump(log, f, indent=4)
    except IOError as e:
        print(f"[ERROR] Failed to save alert log: {e}")

def send_email(subject, body):
    """Send email via AWS SES"""
    try:
        response = ses.send_email(
            Source=SENDER,
            Destination={"ToAddresses": [RECIPIENT]},
            Message={
                "Subject": {"Data": subject},
                "Body": {"Html": {"Data": body}}
            }
        )
        print(f"[SUCCESS] Email sent! Message ID: {response['MessageId']}")
        return True
    except Exception as e:
        print(f"[ERROR] Failed to send email: {e}")
        return False

def should_send_alert(domain, alert_type, alert_log):
    """
    Check if alert should be sent (avoid duplicate alerts)
    alert_type: '30day' or '10day'
    """
    today = datetime.now().strftime("%Y-%m-%d")
    key = f"{domain}_{alert_type}"
    
    # Check if alert already sent today
    if key in alert_log:
        last_sent = alert_log[key].get("last_sent")
        if last_sent == today:
            return False  # Already sent today
    
    return True

def create_email_body(domains_30, domains_10):
    """Create HTML email body"""
    
    body = """
    <html>
    <head>
        <style>
            body { font-family: Arial, sans-serif; color: #333; }
            h2 { color: #007bff; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th { background: #007bff; color: white; padding: 12px; text-align: left; }
            td { padding: 10px; border-bottom: 1px solid #ddd; }
            .critical { color: #f44336; font-weight: bold; }
            .warning { color: #ff9800; font-weight: bold; }
            .footer { margin-top: 30px; font-size: 0.9rem; color: #666; }
        </style>
    </head>
    <body>
        <h2>🔔 SSL Certificate Expiry Alert</h2>
        <p>The following SSL certificates are expiring soon and require your attention:</p>
    """
    
    # 10-day critical alerts
    if domains_10:
        body += """
        <h3 class="critical">⚠️ CRITICAL - Expiring in 10 Days or Less</h3>
        <table>
            <tr>
                <th>Domain</th>
                <th>Project</th>
                <th>Expires On</th>
                <th>Days Left</th>
            </tr>
        """
        for domain in domains_10:
            body += f"""
            <tr>
                <td>{domain['domain']}</td>
                <td>{domain.get('project', '—')}</td>
                <td>{domain.get('expiry_date', '—')}</td>
                <td class="critical">{domain.get('days_left', '—')} days</td>
            </tr>
            """
        body += "</table>"
    
    # 30-day warning alerts
    if domains_30:
        body += """
        <h3 class="warning">⚠️ WARNING - Expiring in 30 Days or Less</h3>
        <table>
            <tr>
                <th>Domain</th>
                <th>Project</th>
                <th>Expires On</th>
                <th>Days Left</th>
            </tr>
        """
        for domain in domains_30:
            body += f"""
            <tr>
                <td>{domain['domain']}</td>
                <td>{domain.get('project', '—')}</td>
                <td>{domain.get('expiry_date', '—')}</td>
                <td class="warning">{domain.get('days_left', '—')} days</td>
            </tr>
            """
        body += "</table>"
    
    body += """
        <div class="footer">
            <p><strong>Action Required:</strong> Please renew these SSL certificates before they expire.</p>
            <p>This is an automated alert from <strong>Team Cloud - BCITS SSL Dashboard</strong></p>
        </div>
    </body>
    </html>
    """
    
    return body

def check_ssl_expiry():
    """Main function to check SSL expiry and send alerts"""
    print("[INFO] Starting SSL expiry check...")
    
    data = read_data()
    if not data:
        print("[WARN] No domains found in data file")
        return
    
    alert_log = read_alert_log()
    today = datetime.now().strftime("%Y-%m-%d")
    
    # Categorize domains
    domains_10_days = []
    domains_30_days = []
    
    for domain in data:
        days_left = domain.get("days_left")
        
        if days_left is None:
            continue
        
        # Critical: 10 days or less
        if days_left <= ALERT_10_DAYS and days_left >= 0:
            if should_send_alert(domain["domain"], "10day", alert_log):
                domains_10_days.append(domain)
                # Mark as alerted
                alert_log[f"{domain['domain']}_10day"] = {
                    "last_sent": today,
                    "days_left": days_left
                }
        
        # Warning: 30 days or less (but more than 10)
        elif days_left <= ALERT_30_DAYS and days_left > ALERT_10_DAYS:
            if should_send_alert(domain["domain"], "30day", alert_log):
                domains_30_days.append(domain)
                # Mark as alerted
                alert_log[f"{domain['domain']}_30day"] = {
                    "last_sent": today,
                    "days_left": days_left
                }
    
    # Send email if there are domains to alert
    if domains_10_days or domains_30_days:
        subject = f"🔔 SSL Certificate Expiry Alert - {len(domains_10_days + domains_30_days)} Domain(s) Expiring Soon"
        body = create_email_body(domains_30_days, domains_10_days)
        
        if send_email(subject, body):
            save_alert_log(alert_log)
            print(f"[INFO] Alert sent for {len(domains_10_days)} critical and {len(domains_30_days)} warning domains")
        else:
            print("[ERROR] Failed to send alert email")
    else:
        print("[INFO] No domains expiring within alert thresholds")

def main():
    """Entry point"""
    try:
        check_ssl_expiry()
    except Exception as e:
        print(f"[ERROR] Unexpected error: {e}")

if __name__ == "__main__":
    main()
