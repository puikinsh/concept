export default {
  slug: 'concept', name: 'Concept', color: '#5246D6',
  mount: '.dashboard-wrapper .dashboard-content > .container-fluid',
  hide: ':scope > .page-header, :scope > .row',
  widgets: ':scope > .row',
  card: 'card',
  body: 'card-body',
  heading: 'h5 card-title',
  primary: 'btn btn-primary',
  secondary: 'btn btn-light',
  input: 'form-control',
  table: 'table table-hover',
  title: 'pageheader-title mb-1',
  destinations: {
    calendar: 'pages/calendar.html',
    email: 'pages/email/inbox.html',
    compose: 'pages/email/compose.html',
    chat: 'pages/chat.html',
    team: 'pages/users.html',
    sales: 'pages/dashboards/sales.html',
    settings: 'pages/settings.html',
    theme: 'pages/settings.html#appearance',
    signin: 'pages/auth/login.html',
    signup: 'pages/auth/signup.html',
    components: 'pages/ui-elements/general.html'
  }
};
