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

export const resetPasswordMail = {
  ka: (link: string) => ({
    subject: 'FoodTaste: პაროლის აღდგენა',
    text: `ახალი პაროლის დასაყენებლად გახსენი ბმული (მოქმედებს 30 წუთი):\n${link}\n\nთუ ეს შენ არ მოგითხოვია, უბრალოდ წაშალე ეს წერილი. პაროლი არ შეიცვლება.`,
  }),
  en: (link: string) => ({
    subject: 'FoodTaste: reset your password',
    text: `Open this link to set a new password (it works for 30 minutes):\n${link}\n\nIf you did not ask for this, ignore this email. Your password stays as it is.`,
  }),
};

export const passwordChangedMail = {
  ka: (link: string) => ({
    subject: 'FoodTaste: პაროლი შეიცვალა',
    text: `შენი ანგარიშის პაროლი შეიცვალა. თუ ეს შენ არ გაგიკეთებია, სასწრაფოდ აღადგინე პაროლი:\n${link}`,
  }),
  en: (link: string) => ({
    subject: 'FoodTaste: your password was changed',
    text: `The password of your account was changed. If this was not you, reset your password now:\n${link}`,
  }),
};

export const googleLinkedMail = {
  ka: (link: string) => ({
    subject: 'FoodTaste: Google-ით შესვლა დაემატა',
    text: `შენს ანგარიშს Google-ით შესვლა დაემატა. თუ ეს შენ არ გაგიკეთებია, აღადგინე პაროლი და მოგვწერე:\n${link}`,
  }),
  en: (link: string) => ({
    subject: 'FoodTaste: Google sign-in was added',
    text: `Sign-in with Google was added to your account. If this was not you, reset your password and contact us:\n${link}`,
  }),
};
