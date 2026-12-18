import { dialog, el, t, read, save } from '../utils/demo.js';
import { showToast } from '../utils/toast.js';
import { setLoading, resetLoading } from '../utils/button-loading.js';

// Timeline functionality
export function initializeTimeline() {
  const visibleActivities = new Set(['user', 'system', 'security', 'transaction', 'milestone']);

  const date = document.getElementById('dateFilter');
  const search = document.getElementById('userSearch');
  const custom = el('div', 'mt-2');
  const dates = ['From', 'To'].map((label) => {
    const input = el('input', 'form-control mb-2');
    input.type = 'date';
    input.setAttribute('aria-label', label);
    input.onchange = updateVisibility;
    custom.append(input);
    return input;
  });
  custom.hidden = true;
  date.after(custom);
  const timeline = document.getElementById('timeline');
  let age = 0;
  for (const node of timeline.children) {
    if (node.matches('.timeline-date')) {
      age++;
    } else if (node.matches('.timeline-item')) node.dataset.days = String(age - 1);
  }
  const day = (offset) => {
    const when = new Date();
    when.setDate(when.getDate() - offset);
    return [
      when.getFullYear(),
      String(when.getMonth() + 1).padStart(2, '0'),
      String(when.getDate()).padStart(2, '0')
    ].join('-');
  };
  function inRange(item) {
    const days = Number(item.dataset.days || 0);
    if (date.value === 'custom')
      return (
        (!dates[0].value || day(days) >= dates[0].value) &&
        (!dates[1].value || day(days) <= dates[1].value)
      );
    return days < ({ today: 1, week: 7, month: 31, year: 366 }[date.value] || 366);
  }
  date.onchange = () => {
    custom.hidden = date.value !== 'custom';
    updateVisibility();
  };
  search.oninput = updateVisibility;
  for (const trigger of timeline.querySelectorAll(
    '.dropdown-item, [data-block] + button, [data-type=transaction] button'
  )) {
    const item = trigger.closest('.timeline-item');
    trigger.onclick = (event) => {
      event.preventDefault();
      const text = [
        item.querySelector('.timeline-header').textContent.trim().replace(/\s+/g, ' '),
        ...Array.from(item.querySelectorAll('.timeline-body p'), (node) => node.textContent.trim())
      ].join('\n');
      const { body, footer } = dialog(trigger.textContent.trim());
      body.append(el('p', 'text-break', text));
      if (trigger.querySelector('.fa-share')) {
        const field = el('textarea', 'form-control');
        field.value = text;
        field.readOnly = true;
        field.onfocus = () => field.select();
        body.append(field);
      } else {
        const link = el('a', 'btn btn-primary', t('Download', 'Descargar', 'تنزيل'));
        link.href = `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`;
        link.download = 'activity.txt';
        footer.append(link);
      }
    };
  }
  // Filter checkboxes
  const filterCheckboxes = document.querySelectorAll('.activity-filters input[type="checkbox"]');
  filterCheckboxes.forEach((checkbox) => {
    checkbox.addEventListener('change', updateVisibility);
  });

  function updateVisibility() {
    visibleActivities.clear();
    filterCheckboxes.forEach((checkbox) => {
      if (checkbox.checked) {
        visibleActivities.add(checkbox.value);
      }
    });

    // Update timeline items visibility
    document.querySelectorAll('.timeline-item').forEach((item) => {
      const { type } = item.dataset;
      if (
        visibleActivities.has(type) &&
        inRange(item) &&
        item.textContent.toLowerCase().includes(search.value.trim().toLowerCase())
      ) {
        item.style.display = 'flex';
      } else {
        item.style.display = 'none';
      }
    });
  }

  // Apply filters button
  document.getElementById('applyFilters').addEventListener('click', function () {
    setLoading(this, 'Applying...');

    setTimeout(() => {
      updateVisibility();
      showToast('Filters applied successfully!', 'success');
      resetLoading(this);
    }, 500);
  });

  // Reset filters
  document.getElementById('resetFilters').addEventListener('click', () => {
    filterCheckboxes.forEach((checkbox) => {
      checkbox.checked = true;
    });
    document.getElementById('dateFilter').value = 'week';
    custom.hidden = true;
    document.getElementById('userSearch').value = '';
    updateVisibility();
  });

  // Refresh timeline
  document.getElementById('refreshTimeline').addEventListener('click', function () {
    setLoading(this, 'Refreshing...');

    setTimeout(() => {
      addNewActivity();
      updateVisibility();
      showToast('Timeline refreshed!', 'info');
      resetLoading(this);
    }, 1000);
  });

  // Export timeline
  document.getElementById('exportTimeline').addEventListener('click', function () {
    setLoading(this, 'Exporting...');

    setTimeout(() => {
      exportTimelineData();
      resetLoading(this, '<i class="fas fa-check me-1"></i>Exported!');
    }, 1500);
  });

  // Load more activities
  document.getElementById('loadMore').addEventListener('click', function () {
    setLoading(this, 'Loading...');

    setTimeout(() => {
      loadMoreActivities();
      updateVisibility();
      this.hidden = true;
      resetLoading(this);
    }, 1000);
  });

  // Like and Reply buttons
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-like]')) {
      const btn = e.target.closest('button');
      btn.classList.toggle('active');
      const icon = btn.querySelector('i');

      if (btn.classList.contains('active')) {
        icon.classList.remove('far');
        icon.classList.add('fas');
        btn.classList.remove('btn-outline-primary');
        btn.classList.add('btn-primary');
      } else {
        icon.classList.remove('fas');
        icon.classList.add('far');
        btn.classList.remove('btn-primary');
        btn.classList.add('btn-outline-primary');
      }
    }

    if (e.target.closest('[data-reply]')) {
      // Show reply input
      const timelineBody = e.target.closest('.timeline-body');
      if (!timelineBody.querySelector('.reply-input')) {
        const replyHtml = `
                    <div class="reply-input mt-3">
                        <div class="input-group">
                            <input type="text" class="form-control" placeholder="Write a reply...">
                            <button class="btn btn-primary" type="button">Send</button>
                        </div>
                    </div>
                `;
        timelineBody.insertAdjacentHTML('beforeend', replyHtml);
      }
    }
  });

  // Send reply
  document.addEventListener('click', (e) => {
    if (e.target.matches('.reply-input button')) {
      const input = e.target.previousElementSibling;
      const replyText = input.value.trim();

      if (replyText) {
        const replyHtml = `
                    <div class="card bg-light mt-2">
                        <div class="card-body py-2">
                            <div class="d-flex align-items-center">
                                <img src="https://ui-avatars.com/api/?name=Current+User&background=667eea&color=fff" alt="Avatar" class="rounded-circle me-2" width="24" height="24">
                                <div class="flex-grow-1">
                                    <small class="fw-bold">You</small>
                                    <p class="mb-0 small" data-no-i18n></p>
                                </div>
                                <small class="text-muted">Just now</small>
                            </div>
                        </div>
                    </div>
                `;

        const replyInput = e.target.closest('.reply-input');
        replyInput.insertAdjacentHTML('beforebegin', replyHtml);
        replyInput.previousElementSibling.querySelector('p').textContent = replyText;
        replyInput.remove();

        showToast('Reply posted!', 'success');
      }
    }
  });

  const block = document.querySelector('[data-block]');
  function draw() {
    const blocked = !!read('timeline.block')[0];
    block.textContent = blocked
      ? t('Unblock · Demo', 'Desbloquear · Demo', 'إلغاء الحظر · تجربة')
      : t('Block IP', 'Bloquear IP', 'حظر العنوان');
    block.classList.toggle('btn-danger', !blocked);
    block.classList.toggle('btn-success', blocked);
    block.setAttribute('aria-pressed', String(blocked));
  }
  block.onclick = () => {
    if (save('timeline.block', [!read('timeline.block')[0]])) draw();
  };
  draw();

  function addNewActivity() {
    const newActivity = `
            <div class="timeline-item new-item" data-type="user">
                <div class="timeline-marker bg-primary"></div>
                <div class="timeline-content">
                    <div class="timeline-header">
                        <img src="https://ui-avatars.com/api/?name=New+Activity&background=667eea&color=fff" alt="Avatar" class="rounded-circle me-2" width="32" height="32">
                        <div class="flex-grow-1">
                            <h6 class="mb-0">System <small class="text-muted">new user registered</small></h6>
                            <small class="text-muted"><i class="far fa-clock me-1"></i>Just now</small>
                        </div>
                        <span class="badge bg-info">New</span>
                    </div>
                    <div class="timeline-body">
                        <p class="mb-0">A new user has joined the platform.</p>
                    </div>
                </div>
            </div>
        `;

    const todaySection = document.querySelector('.timeline-date');
    todaySection.insertAdjacentHTML('afterend', newActivity);

    // Animate new item
    setTimeout(() => {
      document.querySelector('.new-item').classList.add('animate-in');
    }, 100);
  }

  function loadMoreActivities() {
    const activities = [
      {
        type: 'user',
        title: 'Sarah Wilson',
        action: 'uploaded documents',
        time: '3 days ago',
        body: 'Uploaded 5 new documents to the shared folder.',
        avatar: 'Sarah+Wilson',
        bgColor: '9b59b6'
      },
      {
        type: 'system',
        title: 'System Update',
        action: 'installed successfully',
        time: '4 days ago',
        body: 'Version 2.1.0 has been installed with new features and bug fixes.',
        icon: 'fas fa-download text-info'
      },
      {
        type: 'transaction',
        title: 'Payment Received',
        action: 'from client',
        time: '5 days ago',
        body: 'Invoice #INV-2024-0156 has been paid.',
        amount: '+$1,250.00'
      }
    ];

    const loadMoreBtn = document.getElementById('loadMore');
    const end = loadMoreBtn.parentElement;

    activities.forEach((activity) => {
      const activityHtml = createActivityHtml(activity);
      end.insertAdjacentHTML('beforebegin', activityHtml);
      end.previousElementSibling.dataset.days = '3';
    });
  }
  function createActivityHtml(activity) {
    let headerContent = '';

    if (activity.avatar) {
      headerContent = `<img src="https://ui-avatars.com/api/?name=${activity.avatar}&background=${activity.bgColor || '667eea'}&color=fff" alt="Avatar" class="rounded-circle me-2" width="32" height="32">`;
    } else if (activity.icon) {
      headerContent = `<i class="${activity.icon} me-2"></i>`;
    }

    const markerColor =
      {
        user: 'bg-primary',
        system: 'bg-warning',
        security: 'bg-danger',
        transaction: 'bg-success',
        milestone: 'bg-info'
      }[activity.type] || 'bg-secondary';

    return `
            <div class="timeline-item" data-type="${activity.type}">
                <div class="timeline-marker ${markerColor}"></div>
                <div class="timeline-content">
                    <div class="timeline-header">
                        ${headerContent}
                        <div class="flex-grow-1">
                            <h6 class="mb-0">${activity.title} <small class="text-muted">${activity.action}</small></h6>
                            <small class="text-muted"><i class="far fa-clock me-1"></i>${activity.time}</small>
                        </div>
                        ${activity.amount ? `<span class="fw-bold text-success">${activity.amount}</span>` : ''}
                    </div>
                    <div class="timeline-body">
                        <p class="mb-0">${activity.body}</p>
                    </div>
                </div>
            </div>
        `;
  }

  function exportTimelineData() {
    const visibleItems = document.querySelectorAll('.timeline-item:not([style*="display: none"])');
    const data = [];

    visibleItems.forEach((item) => {
      const header = item.querySelector('.timeline-header');
      const body = item.querySelector('.timeline-body');
      const time = header.querySelector('.flex-grow-1 > small')?.textContent || '';
      const title = header.querySelector('h6').textContent;
      const content = body.querySelector('p')?.textContent || '';

      data.push({
        time,
        title,
        content,
        type: item.dataset.type
      });
    });

    // Convert to CSV
    const csv = `Time,Title,Content,Type\n${data
      .map((row) => `"${row.time}","${row.title}","${row.content}","${row.type}"`)
      .join('\n')}`;

    // Download
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'timeline_export.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  }
}

// Initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeTimeline);
} else {
  initializeTimeline();
}
