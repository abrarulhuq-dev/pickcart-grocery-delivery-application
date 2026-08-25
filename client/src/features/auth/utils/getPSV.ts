export function getPasswordStrength(password: string) {
  let score = 0;


  if (password.length >= 6 ) score++;
  if (password.length >= 10) score++;

  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;



  // Normalize to 0–4
  if (score <= 1)
    return { label: "Very Weak", color: "bg-red-500", level: 1};
  if (score <= 3)
    return { label: "Weak", color: "bg-orange-500", level: 2};
  if (score <= 5)
    return { label: "Medium", color: "bg-yellow-500", level: 3};

  return { label: "Strong", color: "bg-green-500", level: 4};
}