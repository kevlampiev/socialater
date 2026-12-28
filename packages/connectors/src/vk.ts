/** VK API: дни рождения друзей (нужен user access token со scope friends). */

export interface VkBirthdayItem {
  name: string;      // «Фамилия Имя»
  day: number;
  month: number;
  year: number | null;
  vkId: number;
}

interface VkUser { id: number; first_name?: string; last_name?: string; bdate?: string }

export async function vkFriendsBirthdays(token: string, apiVersion = '5.199'): Promise<VkBirthdayItem[]> {
  const out: VkBirthdayItem[] = [];
  const count = 1000;
  let offset = 0;
  for (let guard = 0; guard < 20; guard++) {
    const url = 'https://api.vk.com/method/friends.get?fields=bdate,first_name,last_name'
      + `&count=${count}&offset=${offset}&access_token=${encodeURIComponent(token)}&v=${apiVersion}`;
    const res = await fetch(url);
    const data = (await res.json()) as { response?: { items?: VkUser[] } | VkUser[]; error?: { error_msg: string; error_code: number } };
    if (data.error) throw new Error(`VK API ${data.error.error_code}: ${data.error.error_msg}`);
    const items: VkUser[] = Array.isArray(data.response) ? data.response : (data.response?.items ?? []);
    for (const u of items) {
      if (!u.bdate) continue;
      const [d, m, y] = String(u.bdate).split('.').map((x) => Number(x));
      if (!d || !m) continue;
      out.push({
        name: `${(u.last_name || '').trim()} ${(u.first_name || '').trim()}`.trim(),
        day: d, month: m, year: y || null, vkId: u.id
      });
    }
    if (items.length < count) break;
    offset += count;
  }
  return out;
}

export async function vkWhoAmI(token: string, apiVersion = '5.199'): Promise<{ id: number; name: string }> {
  const url = `https://api.vk.com/method/users.get?access_token=${encodeURIComponent(token)}&v=${apiVersion}`;
  const data = (await (await fetch(url)).json()) as { response?: Array<{ id: number; first_name: string; last_name: string }>; error?: { error_msg: string } };
  if (data.error) throw new Error(`VK API: ${data.error.error_msg}`);
  const u = data.response?.[0];
  return { id: u?.id ?? 0, name: `${u?.first_name ?? ''} ${u?.last_name ?? ''}`.trim() };
}
