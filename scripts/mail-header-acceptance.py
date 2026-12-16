"""Offline, conservative gate for a receiver-supplied .eml; no mail is sent."""
import argparse, email, email.policy, json, re
from pathlib import Path

def evaluate(raw, receiver, envelope):
    m = email.message_from_bytes(raw, policy=email.policy.default)
    # Only inspect the first Authentication-Results header; do not accept ARC/intermediary results.
    headers = m.get_all('Authentication-Results', [])
    top = str(headers[0]) if headers else ''
    trust = top.split(';', 1)[0].strip().lower() == receiver.lower()
    parts = [p.strip().lower() for p in top.split(';')[1:]] if trust else []
    def passed(method, field, domain):
        return any(re.match(r'^' + method + r'=pass\b', p) and
                   re.search(r'\b' + re.escape(field) + r'=(?:[^\s;@]*@)?' + re.escape(domain) + r'(?=[\s;)]|$)', p) for p in parts)
    froms = m.get_all('From', [])
    from_ok = len(froms) == 1 and len(froms[0].addresses) == 1 and froms[0].addresses[0].addr_spec.lower() == 'support@okimonkey.com'
    result = {'receiver_header': trust, 'from': from_ok,
              'spf_aligned': passed('spf', 'smtp.mailfrom', envelope),
              'dkim_aligned': passed('dkim', 'header.d', 'okimonkey.com') or passed('dkim','header.i','okimonkey.com'),
              'dmarc_aligned': passed('dmarc', 'header.from','okimonkey.com')}
    return result | {'pass': all(result.values())}

def self_test():
    base = b'From: support@okimonkey.com\r\nAuthentication-Results: mx.google.com; spf=pass smtp.mailfrom=bounce.okimonkey.com; dkim=pass header.i=@okimonkey.com; dmarc=pass header.from=okimonkey.com\r\n\r\n'
    evaluate_one = lambda x: evaluate(x, 'mx.google.com', 'bounce.okimonkey.com')['pass']
    assert evaluate_one(base)
    for old,new in [(b'spf=pass',b'spf=softfail'), (b'dkim=pass', b'dkim=fail'), (b'dmarc=pass',b'dmarc=none'), (b'mx.google.com',b'other.example'), (b'header.i=@okimonkey.com',b'header.i=@other.example'), (b'From: support@',b'From: other@'), (b'smtp.mailfrom=bounce.okimonkey.com',b'smtp.mailfrom=bounce.okimonkey.com.evil.test')]:
        assert not evaluate_one(base.replace(old,new))
    print('mail header self-test 8/8 (synthetic, not received mail)')

if __name__ == '__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('eml',nargs='?');p.add_argument('--receiver',default='mx.google.com');p.add_argument('--envelope-domain',choices=['okimonkey.com','bounce.okimonkey.com'],default='bounce.okimonkey.com');p.add_argument('--self-test',action='store_true')
    a=p.parse_args()
    if a.self_test: self_test()
    else:
        if not a.eml:p.error('receiver-exported .eml required')
        out=evaluate(Path(a.eml).read_bytes(),a.receiver,a.envelope_domain)
        print(json.dumps(out,indent=2));raise SystemExit(0 if out['pass'] else 1)
