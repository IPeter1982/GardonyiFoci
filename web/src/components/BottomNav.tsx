import { NavLink } from 'react-router-dom';
import { CalendarIcon, ChartIcon, PeopleIcon } from '../icons';

const tabs = [
  { to: '/', label: 'Alkalmak', icon: <CalendarIcon />, end: true },
  { to: '/osszesito', label: 'Összesítő', icon: <ChartIcon />, end: false },
  { to: '/jatekosok', label: 'Játékosok', icon: <PeopleIcon />, end: false },
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Fő navigáció">
      <div className="bottom-nav-inner">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => 'tab' + (isActive ? ' active' : '')}>
            <span className="tab-icon">{t.icon}</span>
            {t.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
