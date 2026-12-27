// Tests run in Node with nothing drawn, where the real package cannot load. Jest uses this by itself.
const none = () => null;
module.exports = { __esModule: true, default: none, Circle: function Circle() { return null; }, G: none, Line: none, Path: none, Polygon: none, Polyline: none, Rect: none };
