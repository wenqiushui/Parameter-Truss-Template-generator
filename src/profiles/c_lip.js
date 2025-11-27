import * as THREE from 'three';

export class Point2D {
  constructor(x, y) { this.x = x; this.y = y; }
  clone() { return new Point2D(this.x, this.y); }
  add(o) { return new Point2D(this.x + o.x, this.y + o.y); }
  subtract(o) { return new Point2D(this.x - o.x, this.y - o.y); }
  multiply(s) { return new Point2D(this.x * s, this.y * s); }
  rotate(a) { const c = Math.cos(a), s = Math.sin(a); return new Point2D(this.x * c - this.y * s, this.x * s + this.y * c); }
  distanceTo(o) { const dx = this.x - o.x, dy = this.y - o.y; return Math.sqrt(dx*dx + dy*dy); }
}

export class LineSegment {
  constructor(start, end) { this.start = start; this.end = end; }
  clone() { return new LineSegment(this.start.clone(), this.end.clone()); }
  translate(offset) { this.start = this.start.add(offset); this.end = this.end.add(offset); return this; }
  rotate(angle) { this.start = this.start.rotate(angle); this.end = this.end.rotate(angle); return this; }
  getMidpoint() { return new Point2D((this.start.x + this.end.x)/2, (this.start.y + this.end.y)/2); }
  getLength() { return this.start.distanceTo(this.end); }
}

export class Arc {
  constructor(center, radius, startAngle, endAngle, isCounterClockwise = true) { this.center = center; this.radius = radius; this.startAngle = startAngle; this.endAngle = endAngle; this.isCounterClockwise = isCounterClockwise; }
  clone() { return new Arc(this.center.clone(), this.radius, this.startAngle, this.endAngle, this.isCounterClockwise); }
  translate(offset) { this.center = this.center.add(offset); return this; }
  rotate(angle) { this.center = this.center.rotate(angle); this.startAngle += angle; this.endAngle += angle; return this; }
  getStartPoint() { return new Point2D(this.center.x + this.radius * Math.cos(this.startAngle), this.center.y + this.radius * Math.sin(this.startAngle)); }
  getEndPoint() { return new Point2D(this.center.x + this.radius * Math.cos(this.endAngle), this.center.y + this.radius * Math.sin(this.endAngle)); }
}

export class Profile {
  constructor() { this.segments = []; }
  clone() { const p = new Profile(); p.segments = this.segments.map(s => s.clone()); return p; }
  addLineSegment(start, end) { this.segments.push(new LineSegment(start, end)); return this; }
  addArc(center, radius, startAngle, endAngle, isCounterClockwise = true) { this.segments.push(new Arc(center, radius, startAngle, endAngle, isCounterClockwise)); return this; }
  translate(offset) { this.segments.forEach(s => s.translate(offset)); return this; }
  rotate(angle) { this.segments.forEach(s => s.rotate(angle)); return this; }
  toThreeShape() {
    const shape = new THREE.Shape();
    this.segments.forEach((segment, index) => {
      if (segment instanceof LineSegment) {
        if (index === 0) shape.moveTo(segment.start.x, segment.start.y);
        shape.lineTo(segment.end.x, segment.end.y);
      } else if (segment instanceof Arc) {
        const isCCW = segment.isCounterClockwise;
        const startAngle = segment.startAngle;
        const endAngle = segment.endAngle;
        let angleDiff = endAngle - startAngle;
        if (isCCW && angleDiff < 0) angleDiff += 2 * Math.PI; else if (!isCCW && angleDiff > 0) angleDiff -= 2 * Math.PI;
        const steps = Math.max(3, Math.floor(Math.abs(angleDiff) / (Math.PI / 6)));
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const angle = startAngle + angleDiff * t;
          const x = segment.center.x + segment.radius * Math.cos(angle);
          const y = segment.center.y + segment.radius * Math.sin(angle);
          if (index === 0 && i === 1) shape.moveTo(segment.center.x + segment.radius * Math.cos(startAngle), segment.center.y + segment.radius * Math.sin(startAngle));
          shape.lineTo(x, y);
        }
      }
    });
    return shape;
  }
}

export class PenetrationPointSystem {
  constructor(profile) { this.profile = profile; this.penetrationPoints = {}; }
  addCentroidPoint(name) {
    let total = 0, cx = 0, cy = 0;
    this.profile.segments.forEach(seg => {
      let mid, len;
      if (seg instanceof LineSegment) { mid = seg.getMidpoint(); len = seg.getLength(); }
      else if (seg instanceof Arc) { const diff = seg.isCounterClockwise ? (seg.endAngle - seg.startAngle + 2*Math.PI) % (2*Math.PI) : (seg.startAngle - seg.endAngle + 2*Math.PI) % (2*Math.PI); const midA = seg.startAngle + diff/2; mid = new Point2D(seg.center.x + seg.radius * Math.cos(midA), seg.center.y + seg.radius * Math.sin(midA)); len = Math.abs(diff) * seg.radius; }
      cx += mid.x * len; cy += mid.y * len; total += len;
    });
    if (total > 0) { cx /= total; cy /= total; this.penetrationPoints[name] = { point: new Point2D(cx, cy), description: '', type: 'centroid' }; }
    return this;
  }
  addLineMidpoints() {
    for (let i = 0; i < this.profile.segments.length; i++) {
      const seg = this.profile.segments[i];
      if (seg instanceof LineSegment) { const mid = seg.getMidpoint(); this.penetrationPoints[`LineMid${i}`] = { point: mid, description: '', type: 'line-midpoint', segmentIndex: i }; }
    }
    return this;
  }
  addCustomPoint(name, point, description) { this.penetrationPoints[name] = { point, description, type: 'custom' }; return this; }
  getPenetrationPoint(name) { return this.penetrationPoints[name]; }
  getAllPenetrationPoints() { return this.penetrationPoints; }
  applyPenetrationPoint(name) { const d = this.penetrationPoints[name]; if (!d) return this; const off = d.point.multiply(-1); this.profile.translate(off); for (const k in this.penetrationPoints) { this.penetrationPoints[k].point = this.penetrationPoints[k].point.add(off); } return this; }
}

export function createCorrectCLipSection(dimensions) {
  const { H, B, T, L } = dimensions;
  const profile = new Profile();
  profile
    .addLineSegment(new Point2D(B, L), new Point2D(B, 0))
    .addLineSegment(new Point2D(B, 0), new Point2D(0, 0))
    .addLineSegment(new Point2D(0, 0), new Point2D(0, H))
    .addLineSegment(new Point2D(0, H), new Point2D(B, H))
    .addLineSegment(new Point2D(B, H), new Point2D(B, H - L));
  profile
    .addLineSegment(new Point2D(B - T, H - L), new Point2D(B - T, H - T))
    .addLineSegment(new Point2D(B - T, H - T), new Point2D(T, H - T))
    .addLineSegment(new Point2D(T, H - T), new Point2D(T, T))
    .addLineSegment(new Point2D(T, T), new Point2D(B - T, T))
    .addLineSegment(new Point2D(B - T, T), new Point2D(B - T, L))
    .addLineSegment(new Point2D(B - T, L), new Point2D(B, L));
  const penetrationSystem = new PenetrationPointSystem(profile);
  penetrationSystem
    .addCentroidPoint('Centroid')
    .addLineMidpoints()
    .addCustomPoint('WebCenter', new Point2D(T/2, H/2), '')
    .addCustomPoint('TopFlangeCenter', new Point2D(B/2, H - T/2), '')
    .addCustomPoint('BottomFlangeCenter', new Point2D(B/2, T/2), '')
    .addCustomPoint('TopLipCenter', new Point2D(B - T/2, H - L/2), '')
    .addCustomPoint('BottomLipCenter', new Point2D(B - T/2, L/2), '')
    .addCustomPoint('OuterWebMid', new Point2D(0, H/2), '')
    .addCustomPoint('InnerWebMid', new Point2D(T, H/2), '')
    .addCustomPoint('TopFlangeCenterline', new Point2D(B/2, H - T/2), '')
    .addCustomPoint('BottomFlangeCenterline', new Point2D(B/2, T/2), '');
  return { profile, penetrationSystem, toThreeShape: function(penetrationPointName = null, rotation = 0) { const profileClone = this.profile.clone(); const systemClone = new PenetrationPointSystem(profileClone); for (const [name, point] of Object.entries(this.penetrationSystem.getAllPenetrationPoints())) { systemClone.addCustomPoint(name, point.point.clone(), point.description); } if (penetrationPointName) systemClone.applyPenetrationPoint(penetrationPointName); if (rotation !== 0) profileClone.rotate(rotation); return profileClone.toThreeShape(); } };
}