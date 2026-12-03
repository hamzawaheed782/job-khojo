import { useState } from 'react';

export default function ChipInput({ id, label, values = [], onChange, placeholder }) {
  const [draft, setDraft] = useState('');

  function add(value) {
    const next = value.trim().replace(/,$/, '');
    if (next && !values.some(item => item.toLowerCase() === next.toLowerCase())) {
      onChange([...values, next]);
    }
    setDraft('');
  }

  return (
    <label className="field chip-field" htmlFor={id}>
      <span>{label}</span>
      <div className="chip-control">
        {values.map((value, index) => (
          <span className="skill-chip" key={`${value}-${index}`}>
            {value}
            <button type="button" aria-label={`Remove ${value}`} onClick={() => onChange(values.filter((_, i) => i !== index))}>×</button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          placeholder={placeholder || 'Type a skill and press Enter'}
          onChange={event => {
            const value = event.target.value;
            if (value.includes(',')) add(value);
            else setDraft(value);
          }}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault();
              add(draft);
            }
            if (event.key === 'Backspace' && !draft && values.length) onChange(values.slice(0, -1));
          }}
          onBlur={() => draft && add(draft)}
        />
      </div>
    </label>
  );
}
