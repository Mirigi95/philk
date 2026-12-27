
import React, { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { BrowserRouter } from 'react-router-dom';
import RouteLoader from './RouteLoader';

const root = ReactDOM.createRoot(
  document.getElementById('root')
);

root.render(
  <StrictMode>
    <BrowserRouter>
    <RouteLoader />
      <App />
    </BrowserRouter>
  </StrictMode>
);
