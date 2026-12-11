import { render } from 'preact';
import { App } from './ui/App';
import { installCardZoom } from './ui/cardZoom';
import { installThemes } from './ui/themeStore';
import './ui/styles.css';

installThemes();
installCardZoom();
render(<App />, document.getElementById('app')!);
