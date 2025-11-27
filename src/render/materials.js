export function colorForType(memberType, isSelected) {
  if (isSelected) return 0xFF5252;
  switch(memberType) {
    case 'BOTTOM_CHORD': return 0x2E7D32;
    case 'TOP_CHORD': return 0x1565C0;
    case 'WEB_VERTICAL': return 0xF57C00;
    case 'WEB_DIAGONAL': return 0x6A1B9A;
    case 'B_TRACK': return 0x8D6E63;
    case 'T_TRACK': return 0x5D4037;
    case 'FIELD_STUD': return 0x455A64;
    case 'CRIPPLE_STUD': return 0x78909C;
    case 'HEADER': return 0x9E9D24;
    case 'SILL': return 0xC0CA33;
    default: return 0x757575;
  }
}