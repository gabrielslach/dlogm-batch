# D-Log M Batch (PWA)

    npm i && npm run dev     # then put DJI_DLogM_Rec709.cube in public/luts/

Layout
- `src/engine/`  Isolated video pipeline. No React. `processVideo.ts` is the pure core; `worker.ts` + `client.ts` run it off the main thread. App imports only `src/engine/index.ts`.
- `src/app/`     React UI, queue (`useBatch.ts`), settings, saving.

Extending
- New grade step: edit the fragment shader in `engine/renderer.ts`, add a field to `ProcessOptions`.
- New LUT: drop in `public/luts`, list in `app/config.ts`.
- WebGPU: implement the same `render(frame,w,h,params)` surface as `GlRenderer` and select it in `processVideo.ts`.
