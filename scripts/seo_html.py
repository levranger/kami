from html.parser import HTMLParser

class Node:
    def __init__(self, tag='', attrs=None):
        self.tag, self.attrs, self.children = tag, dict(attrs or []), []
    def text(self):
        return ''.join(x.text() if isinstance(x, Node) else x for x in self.children)
    def find(self, tag):
        return [n for c in self.children if isinstance(c, Node) for n in ([c] if c.tag == tag else []) + c.find(tag)]

class Parser(HTMLParser):
    def __init__(self, html):
        super().__init__(); self.root=Node(); self.stack=[self.root]; self.feed(html)
    def handle_starttag(self, tag, attrs):
        n=Node(tag,attrs); self.stack[-1].children.append(n)
        if tag not in {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}: self.stack.append(n)
    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1,0,-1):
            if self.stack[i].tag == tag: self.stack=self.stack[:i]; break
    def handle_data(self, data): self.stack[-1].children.append(data)

