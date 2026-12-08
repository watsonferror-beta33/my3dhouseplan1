export function editFurniture(items, id, action) {
  if (!items.some(item => item.id === id)) return items;
  if (action === 'delete') return items.filter(item => item.id !== id);
  const moves = { ArrowUp: [0, -.5], ArrowDown: [0, .5], ArrowLeft: [-.5, 0], ArrowRight: [.5, 0] };
  if (action !== 'rotate' && !Object.hasOwn(moves, action)) return items;
  return items.map(item => {
    if (item.id !== id) return item;
    const edit = { x: 0, z: 0, rotation: 0, ...item.edit };
    if (action === 'rotate') edit.rotation = (edit.rotation + Math.PI / 2) % (Math.PI * 2);
    else { edit.x += moves[action][0]; edit.z += moves[action][1]; }
    return { ...item, edit };
  });
}
