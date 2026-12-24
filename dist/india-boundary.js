// India outline is sourced from the Survey of India official downloadable vector.
// Adjacent Natural Earth geometries are clipped against it to avoid overlapping fills.
// The view is a cartographic depiction of India's official claimed boundary, not a map of administrative control.
function indiaBoundaryFeatures(world, patch) {
  const list = topojson.feature(world, world.objects.countries).features;
  if (!patch || !patch.replacements || !patch.replacements['356']) throw Error('India boundary dataset not available');
  return list.filter(f=>!patch.removeNames.includes(f.properties.name)).map(f=>{
    const replacement = patch.replacements[String(f.id)];
    return replacement ? {...f,geometry:replacement} : f;
  });
}
