<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep shared loading and retry states in PageState so private data errors never appear as empty successful lists.
- Keep PWA artwork derived from the official supplied logo; do not create substitute brand assets when the source is missing.
- Keep AI Gateway calls server-only and record validated per-agent results, safe failure status, model identity, run correlation, duration, and returned usage; only completed validated LLM outputs count as AI analysis.
