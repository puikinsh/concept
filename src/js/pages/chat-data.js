import { read } from '../utils/demo.js';

export const contacts = {
  1: 'Sarah Johnson',
  2: 'Mike Davis',
  3: 'Emma Wilson',
  4: 'Design Team',
  5: 'Alex Brown'
};
const initial = {
  1: [
    { text: "Hey! How's the project going?", type: 'left', time: '2:30 PM' },
    {
      text: "Hi Sarah! It's going great. I just finished the dashboard redesign.",
      type: 'right',
      time: '2:32 PM'
    },
    {
      text: "Here's the latest version for your review",
      type: 'right',
      time: '2:33 PM',
      attachment: { name: 'Dashboard_Design_v2.pdf', icon: 'fa-file-pdf' }
    },
    { text: 'Wow, this looks amazing! 🎉', type: 'left', time: '2:35 PM' },
    { text: 'I love the color scheme you chose.', type: 'left', time: '2:35 PM' }
  ],
  2: [
    { text: 'Can you review the latest design?', type: 'left', time: '1:15 PM' },
    { text: "Sure, I'll take a look right now", type: 'right', time: '1:16 PM' }
  ],
  3: [
    { text: 'Thanks for the update!', type: 'left', time: 'Yesterday' },
    {
      text: "You're welcome! Let me know if you need anything else.",
      type: 'right',
      time: 'Yesterday'
    }
  ]
};

// Older locally saved messages did not have IDs. Their order never changes.
export function messages(id) {
  return read(`chat.${id}`, initial[id] || [])
    .filter((row) => typeof row?.text === 'string')
    .map((row, i) => ({
      ...row,
      id: typeof row.id === 'string' ? row.id : `initial-${i}`
    }));
}

export function messageId() {
  return Array.from(window.crypto.getRandomValues(new Uint32Array(3))).join('-');
}
