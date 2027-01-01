---
status: accepted, spend bound amended by ADR-0015, label photo amended by ADR-0023, Tasting Suggestions as a second kind of call added by ADR-0030, model knowledge replaced by proven values from a web lookup in ADR-0031
---

# Autofill runs on the operator's Claude API key, with a per-Owner allowance

Every Owner's Autofill calls Claude Sonnet with one API key that the operator pays for, so every Owner has a monthly Autofill allowance. The alternative, each Owner bringing their own key, would push setup work onto friends who just want to show their bottles. Autofill uses the label photo and model knowledge only, no web search, to keep each call cheap and fast; the Owner reviews every suggestion before it is saved.
