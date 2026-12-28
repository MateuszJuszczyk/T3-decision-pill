export const css = `
.dp-bar{position:relative;z-index:30;flex:none;height:50px;pointer-events:none;font-size:13px;line-height:20px;color:var(--foreground);font-variant-numeric:tabular-nums;interpolate-size:allow-keywords}
/* Over a conversation the pill floats and the text scrolls behind it. Only the start of the conversation keeps clear. */
[data-chat-column]:has(.messages-timeline-scroll.topbar-scroll-fade) .dp-bar{height:0}
[data-chat-column]:has(.dp-bar) .messages-timeline-scroll.topbar-scroll-fade>.legend-list-content-container>:first-child{padding-top:36px}
/* Otherwise (a new thread, or a warning at the top) the pill has a row of its own. The details card keeps its place. */
[data-chat-column]:has(.dp-bar):not(:has(.messages-timeline-scroll.topbar-scroll-fade)) [data-thread-details-panel=inline]{translate:0 -50px}
/* followPrompt() measures the prompt box: --x is its middle, --pill and --sheet the widest closed and open sizes. */
.dp-slot{position:absolute;top:8px;left:var(--x,50%);width:var(--pill,min(46rem,100% - 24px));translate:-50% 0;display:flex;justify-content:center;container-type:inline-size;height:36px}
.dp-slot.open{left:var(--open-x,50%);width:var(--sheet,min(46rem,100% - 24px))}
/* The whole shape moves on one curve. Opening takes its time, closing is quicker. */
.dp-bar{--move:.26s cubic-bezier(.32,.72,0,1);--out:cubic-bezier(.23,1,.32,1)}
.dp-bar:has(.dp-panel.open){--move:.42s cubic-bezier(.32,.72,0,1)}
.dp-slot:is(.open,.closing){transition:left var(--move)}
.dp-panel{position:absolute;top:0;left:50%;translate:-50% 0;width:fit-content;max-width:100%;pointer-events:auto;overflow:hidden;background:var(--popover,var(--background));border:1px solid var(--border);border-radius:18px;box-shadow:0 6px 18px -10px rgb(0 0 0/.45);transition:width var(--move),box-shadow var(--move),border-color .15s ease}
.dp-panel.open{width:100%;box-shadow:0 22px 48px -18px rgb(0 0 0/.55)}
.dp-panel:not(.open):hover{border-color:color-mix(in srgb,var(--foreground) 22%,transparent)}
.dp-counts{display:flex;align-items:center;gap:18px;white-space:nowrap}
.dp-count{display:inline-flex;align-items:center;gap:6px;color:var(--muted-foreground)}
.dp-count b{font-weight:500;color:var(--foreground)}
.dp-count.new svg{color:var(--primary)}
/* The content keeps its open width, so nothing reflows while the pill grows. */
.dp-sheet-clip{width:0;min-width:100%;height:0;overflow:hidden;contain:paint;transition:height var(--move)}
.dp-panel.open .dp-sheet-clip{height:auto}
@starting-style{.dp-panel.open .dp-sheet-clip{height:0}}
/* Sections follow the shape one after another, and leave together before it folds. */
.dp-sheet>*{opacity:0;transition:opacity .12s var(--out)}
.dp-panel.open .dp-sheet>*{opacity:1;transform:none;transition:opacity .26s var(--out) var(--wait,0s),transform .32s var(--out) var(--wait,0s)}
@starting-style{.dp-panel.open .dp-sheet>*{opacity:0;transform:translateY(-8px)}}
.dp-sheet>:nth-child(1){--wait:.07s}.dp-sheet>:nth-child(2){--wait:.11s}.dp-sheet>:nth-child(3){--wait:.15s}.dp-sheet>:nth-child(n+4){--wait:.19s}
.dp-open>*{transition:opacity .2s var(--out)}
@starting-style{.dp-open>*{opacity:0}}
.dp-rest{height:auto;overflow:hidden;margin:0 -10px;padding:0 10px;transition:height .28s var(--out),opacity .2s var(--out)}
@starting-style{.dp-rest{height:0;opacity:0}}
/* When space runs out the least urgent item goes. A number never stands without its word. */
@container (max-width:580px){.dp-count .long{display:none}}
@container (max-width:520px){.dp-line .options{display:none!important}}
@container (max-width:490px){.dp-panel:not(.open) .dp-count.prs:not(:only-child){display:none}}
@container (max-width:400px){.dp-counts{gap:14px}.dp-panel:not(.open) .dp-count.new:not(:only-child){display:none}}
@container (max-width:310px){.dp-panel:not(.open) .dp-count.tests:not(:only-child){display:none}}
.dp-line{display:flex;align-items:center;gap:10px;min-height:34px;padding:0 3px 0 0}
.dp-bar button{cursor:pointer}
.dp-bar .dp-line button{border-radius:14px}
.dp-line>.dp-open{display:flex;align-items:center;gap:8px;flex:1;min-width:0;min-height:34px;padding:0 13px 0 16px;text-align:left}
.dp-first{display:flex;align-items:center;gap:8px;min-width:0}.dp-first .ask{display:inline-flex}
.dp-line .options{display:flex;gap:6px}
.dp-ask button.text{text-align:left}
.dp-bar .cut{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dp-bar .dim{color:var(--muted-foreground)}
.dp-bar .ask{color:var(--warning-foreground,var(--warning));font-weight:500;flex:none}
.dp-bar .fresh{flex:none;color:var(--muted-foreground)}
.dp-bar svg{flex:none}
.dp-bar .chevron{transition:transform .2s var(--out),opacity .2s var(--out)}.dp-bar [aria-expanded=true] .chevron{transform:rotate(180deg)}
.dp-sheet{width:calc(var(--sheet,100cqw) - 2px);position:relative;left:50%;translate:-50% 0;max-height:min(72vh,720px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:8px 16px 24px;mask-image:linear-gradient(#0000,#000 8px,#000 calc(100% - 24px),#0000)}
.dp-sheet>section+section{margin-top:16px;padding-top:16px;border-top:1px solid color-mix(in srgb,var(--border) 70%,transparent)}
/* Icons share one column with the pill above, all text starts on the same line. */
.dp-sheet h3{display:flex;align-items:center;gap:10px;margin:0 0 4px;font-size:13px;line-height:20px;font-weight:500;color:var(--muted-foreground)}
.dp-row .actions{display:flex;gap:12px;flex:none}
.dp-row{--row:color-mix(in srgb,var(--foreground) 5%,var(--popover,var(--background)));position:relative;border-radius:10px;margin:0 -10px;padding:7px 10px 7px 34px;font-size:14px;line-height:21px}
@media(hover:hover){.dp-row{transition:background-color .12s ease}.dp-row:hover{background:var(--row)}
/* Secondary actions show up on the row in use. */
.dp-row .actions{position:absolute;right:0;top:0;padding:7px 10px 7px 40px;border-radius:10px;background:linear-gradient(90deg,#0000,var(--row) 32px);transition:opacity .12s ease}.dp-row:not(:hover):not(:focus-within) .actions{opacity:0}}
.dp-row>.top{display:flex;align-items:flex-start;gap:12px;min-width:0}
/* Statuses and numbers stay on the title's first line, however long the title is. */
.dp-row>.top>:not(.main,.actions){display:flex;align-items:center;height:21px}
.dp-row .main{flex:1;min-width:0;text-align:left;text-wrap:pretty}
.dp-row.decided .main{font-weight:500}
.dp-row.decided .top>button.main{cursor:pointer}
.dp-row .why{margin-top:2px;color:var(--muted-foreground);font-size:13px;line-height:20px;max-width:72ch;overflow-wrap:anywhere;text-wrap:pretty}
.dp-bar .why.folds{max-height:max-content;overflow:hidden;cursor:pointer;transition:max-height .24s var(--out)}
.dp-bar .why.folded{max-height:40px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.dp-row .state{color:var(--muted-foreground);font-size:12px;flex:none;gap:10px}
.dp-row .quiet,.dp-more{color:var(--muted-foreground);font-size:12px;flex:none}
.dp-row .quiet:hover,.dp-more:hover{color:var(--foreground)}
.dp-head{display:flex;align-items:center;margin-bottom:4px}.dp-head h3{margin:0}
.dp-none{margin:0;padding:7px 0 7px 24px;font-size:14px}
.dp-find{display:flex;align-items:center;gap:7px;margin:-4px 0 -4px auto;width:min(210px,56%);height:28px;padding:0 9px;border-radius:9px;background:color-mix(in srgb,var(--foreground) 6%,transparent);transition:background-color .12s ease}
.dp-find:focus-within{background:color-mix(in srgb,var(--foreground) 10%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--foreground) 22%,transparent)}
.dp-bar .dp-find input{flex:1;min-width:0;height:100%;padding:0;border:0;outline:0;background:none;font:inherit;font-weight:400;color:var(--foreground)}
.dp-find input::placeholder{color:var(--muted-foreground)}
.dp-find button{display:inline-flex;padding:3px;margin-right:-4px;color:var(--muted-foreground)}
.dp-row mark{border-radius:3px;background:color-mix(in srgb,var(--foreground) 18%,transparent);color:var(--foreground)}
.dp-more{display:block;margin:6px 0 0 24px;min-height:24px}
/* Only what is going on right now moves. Finished, failed and queued things stand still. */
.dp-bar .go-spin{animation:pill-spin 1s steps(8) infinite}
.dp-bar .go-swirl{animation:pill-swirl 1.6s ease-in-out infinite;transform-origin:50% 20%}
.dp-bar .go-pulse{animation:pill-pulse 1.6s ease-in-out infinite}
.dp-bar .go-look{animation:pill-look 4s ease-in-out infinite}
.dp-bar .go-nudge{animation:pill-nudge 5s ease-in-out .6s infinite;transform-origin:50% 90%}
/* New decisions twinkle twice and settle. */
.dp-bar .go-twinkle{animation:pill-twinkle .9s ease-in-out .3s 2}
@keyframes pill-spin{to{transform:rotate(1turn)}}
@keyframes pill-swirl{0%,100%{transform:rotate(-14deg)}50%{transform:rotate(14deg)}}
@keyframes pill-pulse{50%{opacity:.35}}
@keyframes pill-look{0%,44%,56%,100%{transform:none}50%{transform:scaleY(.15)}}
@keyframes pill-nudge{0%,12%,100%{transform:none}2%,6%{transform:rotate(-9deg)}4%,8%{transform:rotate(9deg)}}
@keyframes pill-twinkle{50%{transform:scale(.6) rotate(45deg);opacity:.4}}
@media(prefers-reduced-motion:reduce){.dp-bar :is(.go-spin,.go-swirl,.go-pulse,.go-look,.go-nudge,.go-twinkle){animation:none}}
/* A question lines up with the sections below. Only its label has a colour. */
.dp-ask{padding:4px 0 4px 24px}.dp-ask+.dp-ask{margin-top:14px}
.dp-ask{overflow:clip;overflow-clip-margin:4px;transition:height .3s var(--out),padding .3s var(--out),opacity .2s var(--out)}.dp-ask.gone{height:0;padding-block:0;opacity:0;overflow-clip-margin:0px}
.dp-ask .label{display:flex;align-items:center;gap:10px;margin:0 0 4px -24px;font-size:13px;font-weight:500;color:var(--warning-foreground,var(--warning))}
.dp-ask .label svg{width:14px;height:14px}
.dp-ask .label a{margin-left:auto;font-size:12px;font-weight:400;color:var(--muted-foreground)}
.dp-ask .text{font-size:15px;line-height:22px;font-weight:500;text-wrap:pretty}
.dp-ask .why{margin-top:2px;color:var(--muted-foreground);max-width:72ch;overflow-wrap:anywhere}
.dp-ask .dp-reply{margin:12px 0 0}.dp-ask .dp-reply+.dp-reply{margin-top:8px}
.dp-reply{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 4px}
.dp-reply input{flex:1;min-width:180px;height:32px;padding:0 11px;border:1px solid var(--input,var(--border));border-radius:var(--control-radius,8px);background:color-mix(in srgb,var(--background) 60%,transparent);font:inherit;font-size:13px;color:inherit}
.dp-reply .dp-button{min-height:32px}
.dp-bar .dp-button{display:inline-flex;align-items:center;min-height:28px;padding:3px 11px;border-radius:var(--control-radius,8px);background:color-mix(in srgb,var(--foreground) 10%,transparent);color:var(--foreground);font-weight:500;text-align:left;transition:background-color .12s ease,scale .12s var(--out)}
.dp-bar .dp-button.first{background:var(--foreground);color:var(--background)}
.dp-bar .dp-button:active{scale:.97}.dp-bar .dp-button:disabled{opacity:.45;cursor:default}
.dp-bar a:hover,.dp-bar button.link:hover{text-decoration:underline}
@media(hover:hover){.dp-bar .dp-button:not(.first):not(:disabled):hover{background:color-mix(in srgb,var(--foreground) 16%,transparent)}.dp-bar .dp-button.first:hover{background:color-mix(in srgb,var(--foreground) 86%,var(--background))}}
.dp-bar :is(button,a,input):focus-visible{outline:2px solid var(--ring);outline-offset:1px;border-radius:5px}
.dp-bar .dp-line button:focus-visible{outline-offset:-2px;border-radius:14px}
.dp-bar .dp-find input:focus-visible{outline:0}
@media(prefers-reduced-motion:reduce){.dp-bar :is(.chevron,.dp-slot,.dp-panel,.dp-sheet-clip,.dp-rest,.dp-ask,.why){transition:none}.dp-panel.open .dp-sheet>*{transform:none!important;transition:opacity .2s}}
`
