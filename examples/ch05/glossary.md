# Fenmoor modelling glossary

Version 2026-12-17. Fenmoor Community Health is fictional. Change this file in the same commit as `spec.c4`, `relationship-rules.json` or any rule that depends on them.

## Element kinds

| Kind | Meaning | Not to be used for |
|---|---|---|
| `person` | A role that acts on the systems, such as a handbook author | Named individuals |
| `system` | Something Fenmoor runs that delivers value to its users, usually owned by one team | A server or a folder |
| `container` | A program that must run for its system to work, such as a script or a build tool | Stored files |
| `datastore` | Files or records that a container reads or writes | Programs |
| `website` | Pages served to readers' browsers | The files before they are copied to a server |
| `external` | A system run by another team or supplier, outside the handbook's boundary | Anything the digital services team can change |

## Tags

| Tag | Meaning | Applied when |
|---|---|---|
| `#generated` | A program rebuilds the contents. Hand edits will be lost | The element's `generatedBy` metadata names that program |
| `#superseded` | Kept for reference. No process reads it as current | A replacement is in use and named in the description |

## Relationship kinds

The source performs the action on the target. Permitted source and target kinds are in `relationship-rules.json`.

| Kind | Meaning | Example |
|---|---|---|
| `invokes` | A person starts a program | Author runs the copy script |
| `edits` | A person changes stored content by hand | Author edits the section files |
| `reads` | A program reads stored content | Site build reads the section files |
| `writes` | A program creates or changes stored or served content | Copy script copies files to the website |
| `uses` | A person or system consults a service while working | Staff read guidance in the website |
| `references` | The source holds addresses that point into the target. Nothing is called at the time | Knowledge base articles link to handbook pages |
| `loads` | A page tells the reader's browser to fetch content from the target | Handbook pages load the feedback widget |
| `sends` | A system passes records to another system as messages or files | The laboratory system sends test results to the results viewer |

Ownership and stewardship are recorded as metadata, never as relationships.

## Metadata keys

| Key | Meaning | Required for |
|---|---|---|
| `key` | Durable identifier from the application or supplier register. Never changes when the element is renamed or moved | `system`, `external` |
| `steward` | Team accountable for the accuracy of this element's description | `system`, `external` |
| `source` | Register or document the facts came from | `system`, `external` |
| `sourceRevision` | Date or revision of that source when last copied | `system`, `external` |
| `reviewed` | Date the steward last confirmed the entry | `system`, `external` |
| `generatedBy` | Identifier of the element that rebuilds this one | Elements tagged `#generated` |
| `rebuild` | Command that rebuilds it | Elements tagged `#generated` |

An absent key means nobody has asked. The value `unknown` means somebody asked and no answer was available. Never replace `unknown` with a guess.
