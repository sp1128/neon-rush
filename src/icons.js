const strokes={
 turnPhone:'<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2M2 12c0-3 1-5 3-6M2 6h3v3m17 3c0 3-1 5-3 6m3 0h-3v-3"/>',
 playSong:'<path fill="currentColor" stroke="none" d="M6 3.9a1 1 0 0 1 1.53-.85l12.6 8.1a1 1 0 0 1 0 1.7l-12.6 8.1A1 1 0 0 1 6 20.1Z"/>',
 stopSong:'<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" stroke="none"/>',
 back:'<path d="m15 5-7 7 7 7"/>',
 next:'<path d="m9 5 7 7-7 7"/>',
 check:'<path d="m4.5 12.5 5 5 10.5-11"/>',
 close:'<path d="m5 5 14 14M19 5 5 19"/>',
 trophy:'<path d="M7 3h10v5c0 4-2.4 6.5-5 6.5S7 12 7 8ZM7 5H3c0 5 1.5 7 5.1 7M17 5h4c0 5-1.5 7-5.1 7M12 15v4m-5 2h10M9.5 19h5"/>',
 sound:'<path d="M11 4 6 9H3v6h3l5 5ZM15 8q4 4 0 8m3-11q7.5 7 0 14"/>',
 mute:'<path d="M11 4 6 9H3v6h3l5 5ZM16 9l6 6m0-6-6 6"/>',
 settings:'<path d="m10 2-.7 2.45-2.03 1.2-2.49-.6-2 3.42 1.78 1.92v2.92l-1.78 1.95 2 3.49 2.56-.58 1.99 1.15L10 22h4l.69-2.68 2.06-1.15 2.47.58 2-3.49-1.76-1.95v-2.92l1.76-1.92-2-3.42-2.47.6-2.06-1.2L14 2Z"/><circle cx="12" cy="12" r="3.45"/>',
 expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
 shrink:'<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
 help:'<circle cx="12" cy="12" r="9.3"/><path d="M9.1 9.1c0-3.1 5.8-3.6 5.8.1 0 2-2.9 2.6-2.9 4.3m0 3.49v.01"/>',
 speed:'<path d="M3.7 18a9.5 9.5 0 1 1 16.6 0M5 18h14m-7-5 5-5"/><circle cx="12" cy="13" r="1.4"/>',
 bolt:'<path d="M14 2 4 14h7l-1 8 10-13h-7Z"/>',
 wheel:'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.1"/><path d="M2.8 10.5h6.9m4.6 0h6.9M4 14l5 1.4 2 5.3M20 14l-5 1.4-2 5.3"/>',
 paint:'<path d="M12 2c1 4.5 7.5 9 7.5 13a7.5 7.5 0 1 1-15 0C4.5 11 11 6.5 12 2Z"/><path d="M8 15q.2 3.1 3.5 3.5"/>',
 flag:'<path d="M4.2 21V4c4.6-3.8 10.8 3.3 16 0v11c-5.2 3.2-11.4-3.8-16 0"/><path d="M9.5 3.5v10.1m5.5-8.8v10M4.5 9c5-3.7 10.3 3.2 15.5 0"/>',
 map:'<path d="M19.5 10c0 4-5.1 9.4-7.5 11.5C9.5 19.4 4.5 14 4.5 10a7.5 7.5 0 1 1 15 0Z"/><circle cx="12" cy="10" r="2.6"/>',
 rotate:'<path d="M6.3 7.5C-.8 10.4 1.1 16 12 16s12.8-5.6 5.7-8.5M9.4 12.4l3.4 3.6-3.4 3.6"/>',
 timer:'<circle cx="12" cy="13.3" r="8.1"/><path d="M9 2h6m-3 0v3.2M17.9 7.6l2-2m-8 7.7 3.2-3.6"/>',
 pause:'<path fill="currentColor" stroke="none" d="M5.5 4h4.6v16H5.5zm8.4 0h4.6v16h-4.6z"/>',
 resume:'<path fill="currentColor" stroke="none" d="M6.5 3.3 21 12 6.5 20.7Z"/>',
 reset:'<path d="M3.8 4v5h5m-5 0a8.7 8.7 0 1 1 .8 8"/>',
 home:'<path d="M2 10 12 3l10 7v11H2ZM6 21v-8h12v8M6 10h12M6 17h12"/>',
 camera:'<path d="M3 7h4l2-3h6l2 3h4q1 0 1 1v11q0 1-1 1H3q-1 0-1-1V8q0-1 1-1Z"/><circle cx="12" cy="13" r="4"/>',
 enter:'<path d="M20 5v9H4m5-5-5 5 5 5"/>',
 record:'<path d="M6 21H2v-8h5m10-3h5v11h-4M8.5 6h7v15h-7z"/>',
 mini:'<path d="M12.4 2.1c2.3 5.7-.6 7.5 2.5 10.2 1.8-1.4 2.2-3.4 2.3-4.9 2.8 3.6 4.1 7.3 2.2 10.6A8.3 8.3 0 0 1 4 14.5c.1-2.5 1.8-5.4 3.5-7.4-.2 2.5.1 3.6.6 4.1 2.2-1.7 3.6-5.9 4.3-9.1Z"/><path d="M9.1 19.3c-.7-2.1.4-4.2 2-5.9.8 1.6 3.8 3 3.1 5.9" stroke-width="1.45"/>',
 nitro:'<path d="m15 4 4 2m-3.1-.4-1.8 3.1M4.2 18 9 8.9l3.5-1.2 4.8 2.7.3 3.1-4.8 9z"/><path d="m12 11-3 3.2 3 .6-2 2.8 4-3.4-2.7-.6Z" stroke-width="1.1"/>',
 drift:'<g transform="rotate(18 14 8)"><path d="m5 10 2-5q.4-1 1.6-1h9.2q1.2 0 1.6 1l1.4 5m-15.8 0h15.8v5H5z"/><path d="M7 12.4h1.5m9.5 0h1"/></g><path d="M6 15c-1 2.8 3.6 2.5 2.3 5.4m5.9-2.2c-.1 1.6 2.9 1.5 1.9 4"/>',
 brake:'<circle cx="12" cy="12" r="7.4"/><path d="M12 8.3v4.2m0 3.3v.1M4.2 4.8a10.8 10.8 0 0 0 0 14.4M19.8 4.8a10.8 10.8 0 0 1 0 14.4"/>',
 left:'<path fill="currentColor" stroke="none" d="M13 3 2 12l11 9v-5.8h9V8.8h-9z"/>',
 right:'<path fill="currentColor" stroke="none" d="m11 3 11 9-11 9v-5.8H2V8.8h9z"/>',
 gas:'<path d="m3 18 9-8 9 8M3 11l9-8 9 8"/>',
 key:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h.3m4 0h.3m4 0h.3m4 0h.3M6 12h.3m4 0h.3m4 0h.3m3 0h.3M8 15.3h8"/>',
 settings2:'<path d="M4 6h9m4 0h3M4 12h3m4 0h9M4 18h9m4 0h3"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="18" r="2"/>',
 group:'<circle cx="9" cy="7.5" r="3.5"/><path d="M2 20v-2.5A4.5 4.5 0 0 1 6.5 13h5a4.5 4.5 0 0 1 4.5 4.5V20M16 4.3a3.5 3.5 0 0 1 0 6.5M18 13.5c3 .7 4 2.7 4 5.5v1"/>',
 car:'<path d="m3 10 2.5-6h13l2.5 6m-18 0h18l1 3v6h-4v-2H6v2H2v-6zm2 3h3m8 0h3M2 8l2 1m16 0 2-1"/>'
}
export function icon(name,cls=''){
 return '<svg class="icon '+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+strokes[name]+'</svg>'
}
export const emblem=`<svg class="mark" viewBox="0 0 90 60" aria-hidden="true"><path fill="currentColor" d="M0 53 28 6h16l7 20L63 6h24L59 53H42L35 32 23 53z"/><path fill="#0a1332" d="M12 53 35 14l10 30 20-33h9L49 53h-5l-9-25-15 25Z"/><path fill="#fff" d="m35 12 10 29 18-30h9L48 51h-5L34 25 17 53H9Z"/><path fill="currentColor" d="M3 18h14l-4 6H1Zm-1 11h9l-3 5H0Z"/></svg>`
export const wordmark=`<div class="brand">${emblem}<span><b>极夜竞速</b><small>NEON RUSH</small></span></div>`
export const arrows=`<svg viewBox="0 0 69 40" fill="currentColor" aria-hidden="true"><path opacity=".3" d="M0 0h14l14 20-14 20H0l14-20Z"/><path opacity=".6" d="M20 0h14l14 20-14 20H20l14-20Z"/><path d="M40 0h14l14 20-14 20H40l14-20Z"/></svg>`
export const iconButton=(id,name,label,cls='')=>`<button type="button" class="square ${cls}" data-do="${id}" title="${label}" aria-label="${label}">${icon(name)}</button>`
