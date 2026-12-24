import sys
def ed(p, *c):
    s = open(p).read()
    for a, b in c:
        n = s.count(a); assert n == 1, (p, n, a[:90]); s = s.replace(a, b)
    open(p, 'w').write(s); print(p, len(c), 'modifiche')
