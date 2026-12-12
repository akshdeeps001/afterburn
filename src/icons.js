const shapes={
 volume:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5zM15 8q4 4 0 8M18 4q8 8 0 16"/>',
 muted:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5zM16 9l6 6m0-6-6 6"/>',
 full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
 settings:'<path d="m9 5 .8-2.8h4.4L15 5l2 .9 2.6-.7 2.1 3.6-1.9 2.1v2.2l1.9 2.1-2.1 3.6-2.6-.7-2 .9-.8 2.8H9.8L9 19l-2-.9-2.6.7-2.1-3.6 1.9-2.1v-2.2L2.3 8.8l2.1-3.6 2.6.7z"/><circle cx="12" cy="12" r="3.3"/>',
 gamepad:'<path d="M7 5h10q3 0 4 5l1.3 6c.7 4-2.5 5-5 2l-2-2H8.7l-2 2c-2.5 3-5.7 2-5-2L3 10q1-5 4-5Z"/><path d="M5.4 10.6h4m-2-2v4M15 11.5h.2m2.4-2h.2"/>',
 route:'<circle cx="5" cy="18" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M7.5 18h10a3.3 3.3 0 0 0 0-6.6H6.5A3.2 3.2 0 0 1 6.5 5h9"/>',
 sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 1v2.5M12 20.5V23M1 12h2.5m17 0H23M4.2 4.2 6 6m12 12 1.8 1.8M4.2 19.8 6 18M18 6l1.8-1.8"/>',
 moon:'<path d="M20.9 13.8A9.1 9.1 0 0 1 10.2 3.1a9 9 0 1 0 10.7 10.7Z" fill="currentColor" stroke="none"/><path fill="currentColor" stroke="none" d="m17 1 1.1 3.3 3.4 1.2-3.4 1.2L17 10l-1.1-3.3-3.4-1.2 3.4-1.2z"/>',
 left:'<path d="m15 6-6 6 6 6" stroke-width="2.5"/>',
 right:'<path d="m9 6 6 6-6 6" stroke-width="2.5"/>',
 up:'<path d="m5 15 7-7 7 7"/>',down:'<path d="m5 9 7 7 7-7"/>',
 arrows:'<path d="m3 5 7 7-7 7m10-14 7 7-7 7" stroke-width="3.4" stroke-linecap="square" stroke-linejoin="miter"/>',
 check:'<path d="m3 12 6 6L21 6" stroke-width="3"/>',
 bolt:'<path d="m14 1-11 13h7L9 23 21 9h-8z" stroke="none" fill="currentColor"/>',
 pause:'<path d="M8 5v14M16 5v14" stroke-width="4" stroke-linecap="butt"/>',
 flag:'<path d="M5 21V4c4-3 8 3 15 0v10c-7 3-11-3-15 0"/><path stroke-width="4" stroke-linecap="butt" d="M7.7 4v4.8m5 .6v5m5-9.3v5"/>',
 clock:'<circle cx="12" cy="13" r="8"/><path d="M10 2h4m-2 3V2m0 6v5l3 1"/>',
 free:'<circle cx="12" cy="12" r="10"/><path d="m7 17 3-7 7-3-3 7z"/>'
}
export function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+shapes[name]+'</svg>'}
