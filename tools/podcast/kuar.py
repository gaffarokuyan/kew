import re,sys
M={'a':'ا','b':'ب','c':'ج','ç':'چ','d':'د','e':'ە','ê':'ێ','f':'ف','g':'گ','h':'ه','ḧ':'ح','i':'','î':'ی','j':'ژ','k':'ک','l':'ل','m':'م','n':'ن','o':'ۆ','p':'پ','q':'ق','r':'ر','s':'س','ş':'ش','t':'ت','u':'و','û':'وو','v':'ڤ','w':'و','x':'خ','ẍ':'غ','y':'ی','z':'ز'}
INIT={'a':'ئا','e':'ئە','ê':'ئێ','i':'ئ','î':'ئی','o':'ئۆ','u':'ئو','û':'ئوو'}
def word(w):
    w=w.lower().replace('rr','\x01')
    if w=='û': return 'و'
    out=''
    for i,ch in enumerate(w):
        if ch=='\x01': out+='ڕ';continue
        if i==0 and ch in INIT: out+=INIT[ch];continue
        if ch=='i' and i==len(w)-1 and len(w)>2: out+='ی';continue
        out+=M.get(ch,ch)
    return out
def kuar(t):
    t=re.sub(r"[A-Za-zÇçÊêÎîÛûŞşḦḧẌẍ]+",lambda m:word(m.group(0)),t)
    return t.replace('?','؟').replace(',','،')
if __name__=='__main__': print(kuar(sys.argv[1]))
