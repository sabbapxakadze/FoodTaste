export type Locale = 'ka' | 'en';

export const registrationMail = {
  ka: (link: string) => ({
    subject: 'FoodTaste: დაასრულე რეგისტრაცია',
    text: `რეგისტრაციის დასასრულებლად გახსენი ბმული (მოქმედებს 24 საათი):\n${link}\n\nთუ ეს შენ არ მოგითხოვია, უბრალოდ წაშალე ეს წერილი.`,
  }),
  en: (link: string) => ({
    subject: 'FoodTaste: finish signing up',
    text: `Open this link to finish signing up (it works for 24 hours):\n${link}\n\nIf you did not ask for this, ignore this email.`,
  }),
};

export const alreadyRegisteredMail = {
  ka: (link: string) => ({
    subject: 'FoodTaste: ანგარიში უკვე გაქვს',
    text: `ვიღაცამ (შესაძლოა შენ) ამ ელფოსტით რეგისტრაცია სცადა. ანგარიში უკვე გაქვს, შედი აქედან:\n${link}`,
  }),
  en: (link: string) => ({
    subject: 'FoodTaste: you already have an account',
    text: `Someone, maybe you, tried to sign up with this email. You already have an account. Sign in here:\n${link}`,
  }),
};
