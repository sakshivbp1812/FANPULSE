import { Icon } from './ui';

type Props = { dot?: boolean; page: string; setPage: (p: any) => void; onCopilot: () => void; copOpen: boolean; onMore: () => void; moreActive: boolean };
export default function BottomTabs({ dot, page, setPage, onCopilot, copOpen, onMore, moreActive }: Props) {
  const tab = (k: string, label: string, icon: string) => (
    <button key={k} className={page === k && !copOpen ? 'tab on' : 'tab'} aria-current={page === k ? 'page' : undefined} onClick={() => setPage(k)}><span className="ico"><Icon n={icon} s={21} />{k === 'dashboard' && dot && <i className="tabdot" aria-label="New key moment" />}</span><span>{label}</span></button>);
  return (
    <nav className="tabbar" aria-label="Main">
      {tab('catchup', 'Catch up', 'bolt')}{tab('dashboard', 'Match', 'grid')}
      <button className={`fab ${copOpen ? 'on' : ''}`} onClick={onCopilot} aria-label="Copilot" aria-pressed={copOpen}><Icon n="sparkle" s={24} /></button>
      {tab('fantasy', 'Players', 'star')}
      <button className={moreActive ? 'tab on' : 'tab'} onClick={onMore}><Icon n="menu" s={21} /><span>More</span></button>
    </nav>
  );
}
