export const MOST_LIKELY_PROMPTS: string[] = [
  'Who is most likely to survive a zombie apocalypse?',
  'Who is most likely to forget their own birthday?',
  'Who is most likely to accidentally reply-all to the entire company?',
  'Who is most likely to adopt 7 stray cats?',
  'Who is most likely to become accidentally famous on TikTok?',
  'Who is most likely to show up 40 minutes late holding iced coffee?',
  'Who is most likely to spend their entire paycheck on snacks?',
  'Who is most likely to talk their way out of a speeding ticket?',
  'Who is most likely to get lost using Google Maps?',
  'Who is most likely to laugh during a super serious meeting?',
  'Who is most likely to win a reality TV survival show?',
  'Who is most likely to stay up until 4 AM reading random Wikipedia pages?',
  'Who is most likely to leave everyone on read for 3 days?',
  'Who is most likely to cry over a dog commercial?',
  'Who is most likely to order the exact same meal at every restaurant?',
  'Who is most likely to start a group chat and immediately mute it?',
  'Who is most likely to forget where they parked their car?',
  'Who is most likely to become a billionaire from a weird side project?',
  'Who is most likely to burn instant noodles?',
  'Who is most likely to bring a full suitcase for a 1-night trip?',
  'Who is most likely to drop their phone on their face in bed?',
  'Who is most likely to say "I’m on my way" while still in the shower?',
  'Who is most likely to befriend the barista everywhere they go?',
  'Who is most likely to survive the longest without Wi-Fi?',
];

export function pickMostLikelyDeck(count = 6): string[] {
  const copy = [...MOST_LIKELY_PROMPTS];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}
