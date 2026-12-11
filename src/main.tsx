import { render } from 'preact';
import { App } from './ui/App';
import { installThemes } from './ui/themeStore';
import './ui/styles.css';

installThemes();
render(<App />, document.getElementById('app')!);
