#set page(paper:"a4",margin: (x:25mm,y:24mm),numbering:"1")
#let navy = rgb("#163449")
#let sea = rgb("#006c63")
#set text(size:12pt,fill:navy,lang:"en")
#set par(leading:0.78em)
#set heading(numbering:"1.1")
#show heading.where(level:1): it => {
  pagebreak(weak:true)
  set text(size:23pt)
  block(above:1em,below:1em)[#if it.numbering != none {counter(heading).display("01") + h(10pt)}#it.body]
}
#show heading.where(level:2): it => block(above:1.5em,below:0.6em)[#text(15pt,fill:sea,weight:"bold",it.body)]
// Let long tables continue onto the next page instead of overflowing it.
#show figure: set block(breakable: true)
#let part(body) = [#metadata(body)]
#v(18%)
#text(13pt,fill:sea,weight:"bold")[BOOK PROSPECTUS  /  DECEMBER 2026]
#line(length:100%,stroke:2pt+sea)
#v(12pt)
#text(35pt,weight:"bold")[$title$]
#v(8pt)
#text(18pt)[$subtitle$]
#v(2em)
#text(14pt)[$for(by-author)$$it.name.literal$$sep$, $endfor$]
#pagebreak()
#outline(depth:1)
