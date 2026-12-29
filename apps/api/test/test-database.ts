/** Tests use their own database next to the development one: "<name>_test". */
export function testDatabaseUrl(url: string): string {
  const result = new URL(url);
  if (!result.pathname.endsWith('_test')) result.pathname += '_test';
  return result.toString();
}
