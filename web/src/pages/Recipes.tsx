import { ChefHat, Plus, Search } from 'lucide-react';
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
      <PageHead title="Recipes" intro="Enter the ingredients once. Macro adds up each serving."><Link className="btn btn-primary" to="/recipes/new"><Plus size={18} aria-hidden="true" />Create a recipe</Link></PageHead>
      <div className="toolbar"><label className="search"><Search size={20} aria-hidden="true" /><input type="search" aria-label="Search recipes" placeholder="Search recipes" value={search} onChange={(e) => setSearch(e.target.value)} /></label></div>
      <Loaded query={recipes}>
        {(list) => list.length === 0
          ? <Empty icon={ChefHat} action={<Link className="btn btn-primary" to="/recipes/new">Create a recipe</Link>}>{text ? `No recipes match “${text}”.` : 'Cook for the family? Save the recipe here and see the calories in one plate.'}</Empty>
          : (
            <ul className="cards">
              {list.map((r) => (
                <li key={r.id} className="food card">
                  <Link to={`/recipes/${r.id}`} tabIndex={-1} aria-hidden="true"><Thumb src={r.image} /></Link>
                  <div className="food-text">
                    <small>{r.isOwner ? 'Your recipe' : 'Shared by another user'}</small>
                    <h2><Link to={`/recipes/${r.id}`}>{r.name}</Link></h2>
                    <p className="muted">{r.servings === 1 ? '1 serving' : `${r.servings} servings`}, {r.ingredients.length === 1 ? '1 ingredient' : `${r.ingredients.length} ingredients`}</p>
                  </div>
                  <div className="food-foot"><p className="num"><strong>{whole(r.nutrition.perServing.calories)}</strong> kcal a serving</p></div>
                </li>
              ))}
            </ul>
          )}
      </Loaded>
    </>
  );
}
