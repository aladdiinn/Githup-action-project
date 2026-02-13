import ssl
import socket
import json
import sys
from datetime import datetime
from urllib.parse import urlparse

def parse_cert_date(date_str):
    """Parse cert date safely across GMT/UTC variations."""
    formats = [
        "%b %d %H:%M:%S %Y %Z",
        "%b %d %H:%M:%S %Y GMT",
        "%b %d %H:%M:%S %Y"
    ]
    for fmt in formats:
        try:
            return datetime.strptime(date_str, fmt)
        except ValueError:
            continue
    raise ValueError(f"Unrecognized date format: {date_str}")

def get_registrar_from_cert(cert, hostname):
    """
    Try to determine registrar from certificate issuer.
    This is a fallback method when whois is not available.
    """
    try:
        # Get issuer information
        issuer = dict(x[0] for x in cert.get('issuer', []))
        organization = issuer.get('organizationName', '').lower()
        common_name = issuer.get('commonName', '').lower()
        
        # Common certificate authorities and their associations
        if 'godaddy' in organization or 'godaddy' in common_name:
            return 'GoDaddy'
        elif 'sectigo' in organization or 'comodo' in organization:
            return 'Sectigo'
        elif "let's encrypt" in organization or 'lets encrypt' in common_name:
            return "Let's Encrypt"
        elif 'digicert' in organization:
            return 'DigiCert'
        elif 'cloudflare' in organization or 'cloudflare' in common_name:
            return 'Cloudflare'
        elif 'amazon' in organization or 'aws' in organization:
            return 'AWS'
        elif 'google' in organization:
            return 'Google'
        elif 'entrust' in organization:
            return 'Entrust'
        elif 'globalsign' in organization:
            return 'GlobalSign'
        
        # If we can't determine, just return Unknown
        return 'Unknown'
        
    except Exception:
        return 'Unknown'

def get_ssl_expiry(domain):
    try:
        # Handle both URL and plain domain
        parsed = urlparse(domain if domain.startswith("http") else "https://" + domain)
        hostname = parsed.hostname
        port = parsed.port or 443

        if not hostname:
            raise ValueError("Invalid domain or URL")

        cert = None
        
        # Step 1: Try verified SSL context
        try:
            context = ssl.create_default_context()
            with socket.create_connection((hostname, port), timeout=10) as sock:
                with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                    cert = ssock.getpeercert()
        except ssl.SSLError:
            # Step 2: Fallback to unverified SSL (self-signed, partial chain)
            context = ssl._create_unverified_context()
            with socket.create_connection((hostname, port), timeout=10) as sock:
                with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                    cert = ssock.getpeercert()

        if not cert:
            raise ValueError("No certificate returned by server")

        # Extract dates safely
        issued_on = parse_cert_date(cert["notBefore"])
        expiry_date = parse_cert_date(cert["notAfter"])
        days_left = (expiry_date - datetime.utcnow()).days

        # Get registrar information from certificate
        registrar = get_registrar_from_cert(cert, hostname)

        return {
            "domain": hostname,
            "issued_on": issued_on.strftime("%A, %B %d, %Y at %I:%M:%S %p"),
            "expiry_date": expiry_date.strftime("%A, %B %d, %Y at %I:%M:%S %p"),
            "days_left": days_left,
            "status": "OK",
            "registrar": registrar,
            "error": None
        }

    except ssl.SSLError as e:
        return {
            "domain": domain, 
            "status": "SSL Error", 
            "error": str(e),
            "registrar": "Unknown",
            "issued_on": None,
            "expiry_date": None,
            "days_left": None
        }
    except socket.gaierror:
        return {
            "domain": domain, 
            "status": "DNS Error", 
            "error": "Unable to resolve domain",
            "registrar": "Unknown",
            "issued_on": None,
            "expiry_date": None,
            "days_left": None
        }
    except socket.timeout:
        return {
            "domain": domain, 
            "status": "Timeout", 
            "error": "Connection timed out",
            "registrar": "Unknown",
            "issued_on": None,
            "expiry_date": None,
            "days_left": None
        }
    except Exception as e:
        return {
            "domain": domain, 
            "status": "Error", 
            "error": str(e),
            "registrar": "Unknown",
            "issued_on": None,
            "expiry_date": None,
            "days_left": None
        }

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python3 check_ssl.py <domain>")
        sys.exit(1)

    domain = sys.argv[1].strip()
    result = get_ssl_expiry(domain)
    print(json.dumps([result], indent=4))