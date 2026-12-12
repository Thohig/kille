import { render } from 'preact';
import { lang } from './i18n';
import { App } from './ui/App';
import { installCardZoom } from './ui/cardZoom';
import { installThemes } from './ui/themeStore';
import './ui/styles.css';

document.documentElement.lang = lang();
installThemes();
installCardZoom();
render(<App />, document.getElementById('app')!);
