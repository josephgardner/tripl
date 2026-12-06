# Tripl protocol research handoff

Start with [the research prompt](RESEARCH_PROMPT.md) and [the research findings](research/research-note.md). Use the historical draft in [README.md](README.md), the editor in [index.html](index.html), and the [Graphviz appendix](graphviz.md) to check what the project promised and what it demonstrated.

## Reproduce the baseline

From the repository root, use a Python environment with RDFLib 7.5.0 and run:

```sh
python research/probe.py
```

Compare the output with [the recorded results](research/probe-results.txt). The probe uses [local fixtures](research/fixtures/) to check the expanded book graph and error cases. A passing result establishes agreement on those cases. Read the probe's scope before drawing broader conclusions.

## Make the next decision

Treat the [candidate specification](research/candidate-spec.md) as a hypothesis. Design approval remains open. Independently investigate competing approaches, including inline aliases and existing RDF formats. Give each alternative the same editing task and expected graph. Record what a second reader needs to recover the graph and which cases produce a different graph or an error.

Follow the evidence even if it invalidates the proposal. Record counterexamples, limits, and what would change the recommendation. Keep findings, experimental code, and fixtures under `research/`. Preserve the historical draft and editor for comparison. Keep this work on `ai-research` for review. A production implementation and any merge to `main` require a separate decision.
