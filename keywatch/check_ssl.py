import ssl
import socket
import json
from datetime import datetime, timezone

DOMAINS = [
    "mdmapi-dopap.bsmartami.com",
    # Add more domains here if needed
]

def get_ssl_expiry(domain):
    """Fetch SSL expiry date for a given domain"""
    context = ssl.create_default_context()
    with socket.create_connection((domain, 443), timeout=5) as sock:
        with context.wrap_socket(sock, server_hostname=domain) as ssock:
            cert = ssock.getpeercert()
            notAfter = cert['notAfter']  # e.g. 'Apr 10 12:00:00 2026 GMT'
            expiry = datetime.strptime(notAfter, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
            now = datetime.now(timezone.utc)
            diff = expiry - now
            days_left = round(diff.total_seconds() / 86400, 1)  # precise days left
            return expiry, days_left

def check_domains(domains):
    """Check all domains and return results"""
    results = []
    for domain in domains:
        try:
            expiry, days_left = get_ssl_expiry(domain)
            days_left_int = int(days_left)
            status = (
                "ok" if days_left_int > 14
                else "warning" if days_left_int > 0
                else "expired"
            )
            results.append({
                "domain": domain,
                "expiry_date": expiry.strftime("%Y-%m-%d %H:%M:%S UTC"),
                "days_left": days_left_int,
                "status": status
            })
        except Exception as e:
            results.append({
                "domain": domain,
                "error": str(e)
            })
    return results

if __name__ == "__main__":
    output = check_domains(DOMAINS)
    with open("/home/mannan/keywatch/data/expiry_data.json", "w") as f:
        json.dump(output, f, indent=4)
    print(json.dumps(output, indent=4))

