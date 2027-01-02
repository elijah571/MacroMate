import { useState } from 'react';
import { Link } from 'react-router';
import { useRecipesQuery } from '../api/hooks';
import { Thumb } from '../components/food';
import { Empty, Loaded, PageHead } from '../components/ui';
import { whole } from '../lib/format';
import { useDebounced } from '../lib/useDebounced';

export default function Recipes() {
  const [search, setSearch] = useState('');
  const text = useDebounced(search.trim());
  const recipes = useRecipesQuery(text ? { search: text } : {});
  return (
    <>
      <PageHead title="Recipes"><Link className="btn btn-primary" to="/recipes/new">Create a recipe</Link></PageHead>
      <div className="filters"><div className="field grow"><label htmlFor="search">Search</label><input id="search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></div></div>
      <Loaded query={recipes}>
        {(list) => list.length === 0 ? <Empty>{text ? `No recipes match “${text}”.` : 'Create a recipe from its ingredients and Macro adds up the calories for each serving.'}</Empty> : (
          <ul className="meals">
            {list.map((r) => (
              <li key={r.id}>
                <Thumb src={r.image} />
                <div><Link to={`/recipes/${r.id}`}>{r.name}</Link><span className="muted">{r.servings === 1 ? '1 serving' : `${r.servings} servings`}{r.isOwner ? '' : ', shared by another user'}</span></div>
                <span className="num">{whole(r.nutrition.perServing.calories)} kcal a serving</span>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </>
  );
}
