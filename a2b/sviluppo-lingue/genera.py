# genera js/testi.js dalle tabelle testi1.py e testi2.py (italiano → inglese, russo, spagnolo)
import json, os
qui = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(qui, 'testi1.py')).read())
exec(open(os.path.join(qui, 'testi2.py')).read())
D = {'en': {}, 'ru': {}, 'es': {}}
for r in T + T2:
    if r[1] is None: continue
    for i, l in enumerate(['en', 'ru', 'es']): D[l][r[0]] = r[i + 1]
import re
schemi = [[p[0]] + [re.sub(r'\\(\d)', r'$\1', x) for x in p[1:]] for p in P]  # in JavaScript i gruppi si scrivono $1, $2
out = ('/* Hey U! · i testi dell’app in inglese, russo e spagnolo (generato da sviluppo-lingue/genera.py: non modificare a mano) */\n'
       '(function () {\n  \'use strict\';\n  const A = window.A2B;\n'
       '  A.TESTI = ' + json.dumps(D, ensure_ascii=False, indent=1) + ';\n'
       '  A.SCHEMI = ' + json.dumps(schemi, ensure_ascii=False) + ';\n})();\n')
open(os.path.join(qui, '..', 'js', 'testi.js'), 'w').write(out)
print(len(D['en']), 'frasi,', len(schemi), 'schemi')
