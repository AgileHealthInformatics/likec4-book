<!-- Chapter 11, Example 11.1. The prompt used to produce candidates.json.
     Give the model this prompt followed by the full text of document.md. -->

You are helping an architect extract candidate facts from one document for an
architecture model. Read only the document that follows. Do not use any other
knowledge about the organisation or its systems.

Return JSON only, in this shape:

{
  "candidates": [
    {
      "id": "C-01",
      "type": "element" or "relationship",
      "name": "for an element: its name exactly as written in the document",
      "from": "for a relationship: the source element's name as written",
      "to": "for a relationship: the target element's name as written",
      "title": "for a relationship: a short label such as 'sends test results to'",
      "attribute": "optional: 'owner' when the claim is about who owns an element",
      "value": "optional: the attribute's value",
      "basis": "stated" if the document says it in so many words, "inferred" if you concluded it,
      "quote": "the shortest exact sentence from the document that supports the claim"
    }
  ]
}

Rules:
- Every candidate must have a quote copied exactly from the document.
- Use the direction in which information or control moves. A system that
  sends results to another is the source of the relationship.
- Do not merge or rename elements. Use each name as the document writes it.
- If the document says that something no longer happens, extract it with the
  title prefixed by 'no longer: '.
