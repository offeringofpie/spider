import { defaultStore, useStore } from '../store/store';

export default function FontSwitcher() {
  const [state, setState] = useStore(defaultStore);

  const change = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setState({ font: e.target.value });
  };

  return (
    <select
      aria-label="Font"
      className="select select-primary  border-l-0 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-base-100 text-primary text-sm rounded-none rounded-r-xl first:rounded-l-xl first:border-l cursor-pointer transition-all"
      defaultValue={state.font}
      onChange={change}
      onBlur={change}
      tabIndex={state.showSettings ? 0 : -1} // Integrated accessibility
    >
      <option disabled>Select Font</option>
      <option value="font-comic">Comic</option>
      <option value="font-cursive">Cursive</option>
      <option value="font-fantasy">Fantasy</option>
      <option value="font-mono">Mono</option>
      <option value="font-sans">Sans-serif</option>
      <option value="font-serif">Serif</option>
      <option value="font-typewriter">Typewriter</option>
      <option value="font-editorial">Editorial</option>
    </select>
  );
}
