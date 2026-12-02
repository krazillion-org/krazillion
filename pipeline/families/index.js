// Every family the generator knows. Add a family by writing a file with
// defineFamily (see define.js) and listing it here.
import albumsByArtist from './albums-by-artist.js'
import countriesBordering from './countries-bordering.js'
import filmsByDirector from './films-by-director.js'
import gamesInSeries from './games-in-series.js'
import novelsByAuthor from './novels-by-author.js'

export const families = Object.fromEntries(
  [filmsByDirector, albumsByArtist, novelsByAuthor, countriesBordering, gamesInSeries].map((family) => [family.id, family]),
)
