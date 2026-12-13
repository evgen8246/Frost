import { mount } from './mount'
import { App } from './App'

// Keep existing browser preview links working after the tray entry point moved.
if (new URLSearchParams(window.location.search).get('view') === 'tray') {
  window.location.replace('./tray.html')
} else {
  void mount(<App />)
}
