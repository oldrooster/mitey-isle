# Makes one raw take, with Lyria 4 unless the prompt names another model, and a picture for the mood if it names one:   python3 tools/music/gen.py cove out_dir
# The Gemini key is added by the network proxy, or set GEMINI_API_KEY to use your own.
import base64, json, os, sys, urllib.request
here = os.path.dirname(os.path.abspath(__file__)); P = json.load(open(here + '/prompts.json')); name, out = sys.argv[1], sys.argv[2]
prompt = P[name]['p'] + ' ' + P['_' + P[name].get('rules', 'rules')]
parts = [{'text': prompt}]
if 'image' in P[name]: parts.append({'inlineData': {'mimeType': 'image/jpeg', 'data': base64.b64encode(open(f"{here}/{P[name]['image']}", 'rb').read()).decode()}})
req = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/' + P[name].get('model', 'lyria-4') + ':generateContent', json.dumps({'contents': [{'parts': parts}], 'generationConfig': {'responseModalities': ['AUDIO']}}).encode(), {'Content-Type': 'application/json', 'x-goog-api-key': os.environ.get('GEMINI_API_KEY', 'proxy')})
try: r = json.load(urllib.request.urlopen(req, timeout=580))
except urllib.error.HTTPError as e: sys.exit(f'{name}: {e.code} {e.read()[:900].decode()}')
n = 0
for c in r.get('candidates', []):
    for p in c.get('content', {}).get('parts', []):
        d = p.get('inlineData')
        if d: n += 1; ext = 'mp3' if 'mp' in d['mimeType'] else 'wav' if 'wav' in d['mimeType'] else 'bin'; f = f'{out}/{name}.{ext}'; open(f, 'wb').write(base64.b64decode(d['data'])); print(name, d['mimeType'], os.path.getsize(f))
        elif 'text' in p: print(name, 'text:', p['text'][:300].replace('\n', ' '))
print(name, r.get('usageMetadata')); n or sys.exit(json.dumps(r)[:900])
