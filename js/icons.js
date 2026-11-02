window.App = window.App || {};
(function () {
  var A = App, h = window.OrcUI.html;
  A.ICONS = [
    { k: 'idea', label: 'Idea', d: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.6.5.8 1.2.8 2V16h6v-.4c0-.8.2-1.5.8-2A6 6 0 0 0 12 3z' },
    { k: 'info', label: 'Info', d: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.5v.01' },
    { k: 'warning', label: 'Warning', d: 'M12 3.5 2.5 20h19L12 3.5zM12 10v4.5M12 17.5v.01' },
    { k: 'check', label: 'Done', d: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l3 3 5-6' },
    { k: 'star', label: 'Star', d: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.8 6.4 20l1.3-6.2L3 9.5l6.3-.7L12 3z' },
    { k: 'zap', label: 'Zap', d: 'M13 2.5 4.5 13.5H12L11 21.5 19.5 10.5H12L13 2.5z' },
    { k: 'flag', label: 'Flag', d: 'M5 21V4M5 4h11l-2 4 2 4H5' },
    { k: 'pin', label: 'Pin', d: 'M12 17v5M8 3h8l-1 6 3 4H6l3-4-1-6z' },
    { k: 'bookmark', label: 'Bookmark', d: 'M6 3h12v18l-6-4.5L6 21V3z' },
    { k: 'heart', label: 'Heart', d: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z' },
    { k: 'bell', label: 'Bell', d: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2zM10 21h4' },
    { k: 'quote', label: 'Quote', d: 'M9 8H6a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3V8zM9 14c0 2-1 3-3 3M19 8h-3a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3V8zM19 14c0 2-1 3-3 3' },
    { k: 'lock', label: 'Lock', d: 'M6 11h12v10H6V11zM8 11V8a4 4 0 0 1 8 0v3' },
    { k: 'fire', label: 'Fire', d: 'M12 21c4 0 6-2.5 6-6 0-3-2-5-3-7-1 2-2 3-3 3 0-3-1-5-3-7 0 4-4 6-4 11 0 3.5 2 6 7 6z' },
    { k: 'sparkles', label: 'Sparkles', d: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 16v4M17 18h4' },
    { k: 'note', label: 'Note', d: 'M6 3h9l4 4v14H6V3zM14 3v5h5M9 13h7M9 17h7' }
  ];
  A.iconSvg = function (k) {
    var i = A.ICONS.find(function (x) { return x.k === k; }) || A.ICONS[0];
    return h`<svg viewBox='0 0 24 24' aria-hidden='true'><path d=${i.d}/></svg>`;
  };
})();
