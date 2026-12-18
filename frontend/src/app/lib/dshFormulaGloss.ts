import type { ContrastSet, WordEntry } from '../types/dsh';

/**
 * Từ điển giải thích nghĩa tiếng Việt cho các công thức ngữ pháp / cụm từ
 * xuất hiện trong khối Quy tắc (formula_de) không khớp trực tiếp 1-1 với lemma.
 */
const FORMULA_GLOSS_MAP: Record<string, string> = {
  'Nomen: Artikel + Nomen, Plural': 'Danh từ: ghi kèm mạo từ (der/die/das) + dạng số nhiều',
  'Verb: Präsens – Präteritum – Perfekt + Präposition/Kasus':
    'Động từ: 3 dạng chia thì (Hiện tại – Quá khứ – Hoàn thành) + giới từ & cách',
  'es handelt sich um + A': 'đề cập đến, nói về (+ Akkusativ)',
  'handeln von + D': 'nói về chủ đề gì (+ Dativ, không có sich)',
  'es geht um + A': 'xoay quanh vấn đề gì (+ Akkusativ)',
  'Meiner Meinung/Ansicht nach + Verb (Position 2) + Subjekt …':
    'Theo ý kiến/quan điểm của tôi + Động từ (vị trí 2) + Chủ ngữ …',
  'etwas (A) untersuchen': 'nghiên cứu, khảo sát cái gì (+ Akkusativ)',
  'eine Umfrage durchführen': 'tiến hành một cuộc khảo sát',
  'sich ergeben aus + D': 'rút ra từ, là kết quả của (+ Dativ)',
  'Daten auswerten': 'phân tích, đánh giá dữ liệu',
  'Maßnahmen gegen + A treffen/ergreifen': 'đưa ra / áp dụng biện pháp chống lại (+ Akkusativ)',
  'ein Gesetz erlassen': 'ban hành một đạo luật',
  'sich für + A engagieren/einsetzen': 'tích cực hoạt động / đấu tranh vì (+ Akkusativ)',
  'steigen/sinken von + D auf + A': 'tăng/giảm từ mức nào (Dativ) lên/xuống mức nào (Akkusativ)',
  'um + A steigen/sinken': 'tăng/giảm thêm bao nhiêu (mức chênh lệch + Akkusativ)',
  'auf + A steigen/sinken': 'tăng/giảm đạt tới mức đích (+ Akkusativ)',
  'der Anstieg um + A': 'sự gia tăng thêm bao nhiêu (+ Akkusativ)',
  'der Rückgang um + A': 'sự sụt giảm đi bao nhiêu (+ Akkusativ)',
  'eine steigende Tendenz aufweisen': 'cho thấy xu hướng đang tăng',
  stagnieren: 'trì trệ, chững lại (không tăng không giảm)',
  'beitragen → trägt … bei': 'đóng góp, góp phần (động từ tách)',
  'abhängen → hängt … ab': 'phụ thuộc vào (động từ tách)',
  'ankommen → kommt … an': 'phụ thuộc vào / đến nơi (động từ tách)',
  'sich auswirken → wirkt sich … aus': 'tác động, ảnh hưởng đến (động từ tách phản thân)',
  'auf + A → darauf': 'giới từ auf → trạng từ chỉ vật darauf (vào việc đó)',
  'an + D/A → daran': 'giới từ an → trạng từ chỉ vật daran (ở/vào điều đó)',
  'in + D/A → darin': 'giới từ in → trạng từ chỉ vật darin (trong việc đó)',
  'über + A/D → darüber': 'giới từ über → trạng từ chỉ vật darüber (về việc đó)',
  'zu + D → dazu': 'giới từ zu → trạng từ chỉ vật dazu (để/tới việc đó)',
  'von + D → davon': 'giới từ von → trạng từ chỉ vật davon (từ/về điều đó)',
  'mit + D → damit': 'giới từ mit → trạng từ chỉ vật damit (với/bằng điều đó)',
  'für + A → dafür': 'giới từ für → trạng từ chỉ vật dafür (cho/vì việc đó)',
  'be- + Stamm': 'tiền tố be- (không tách) — thường biến thành ngoại động từ (+ A)',
  'ver- + Stamm': 'tiền tố ver- (không tách) — chỉ sự biến đổi, quá trình hoặc sai lệch',
  'über- + Stamm': 'tiền tố über- (thường không tách trong nghĩa trừu tượng)',
  'unter- + Stamm': 'tiền tố unter- (thường không tách trong nghĩa trừu tượng)',
  'Adjektiv + -en': 'tính từ + đuôi -en tạo thành động từ',
  'be-/er-/ver- + Adjektiv + -en': 'tiền tố be-/er-/ver- + tính từ + -en (làm cho trở nên …)',
  'jemandem (D) etwas (A) ermöglichen/erleichtern':
    'tạo điều kiện / làm dễ dàng cho ai (D) việc gì (A)',
  'Subjekt + Verb + sich + …': 'Chủ ngữ + Động từ + đại từ phản thân sich + …',
  'Um + A + Verb + Subjekt + sich + …': 'Khi đảo trạng ngữ lên đầu: Động từ vị trí 2 + Chủ ngữ + sich',
  'etwas bewirkt, dass …': 'điều gì đó dẫn đến / gây ra việc rằng …',
  'etwas auslösen: etwas (A) auslösen': 'châm ngòi, gây ra cái gì (+ Akkusativ)',
  'etwas hat zur Folge, dass …': 'điều gì đó kéo theo hệ quả là …',
  'ich/er + Präteritumstamm (ohne Endung)': 'ngôi ich và er/sie/es dùng thân quá khứ (không thêm đuôi)',
  'du + -st': 'ngôi du thêm đuôi -st vào thân quá khứ',
  'wir/sie + -en': 'ngôi wir và sie/Sie thêm đuôi -en vào thân quá khứ',
  'Funktionsverb + (Präposition +) Nomen im festen Kasus':
    'Động từ chức năng + (Giới từ +) Danh từ ở cách cố định',
  'Verb + -ung → die + Substantiv': 'Động từ + hậu tố -ung → danh từ giống cái (die)',
  'Adjektiv + -heit/-keit → die + Substantiv':
    'Tính từ + hậu tố -heit/-keit → danh từ giống cái (die)',
  'Singular: das Datum': 'Số ít: das Datum (ngày tháng / một dữ kiện đơn lẻ)',
  "Plural: die Daten (Pluralwort im Sinne von 'Daten')":
    'Số nhiều: die Daten (dữ liệu — luôn chia động từ ở số nhiều)',
  'der + N … den/dem/des + N + (e)n':
    'Danh từ giống đực nhóm N-Deklination: thêm -(e)n ở mọi cách trừ Nominativ số ít',
  'männlich: -er / -ling / -ist / -ent': 'giống đực: thường có đuôi -er, -ling, -ist, -ent',
  'weiblich: + -in (Umlaut kann entstehen)':
    'giống cái: thêm đuôi -in (có thể biến âm Umlaut)',
  'Genitiv vor dem Nomen: wegen des Wetters': 'giới từ Genitiv đứng trước danh từ (vì thời tiết)',
  'nachgestellt: dem Bericht zufolge / der Ordnung halber':
    'giới từ đứng sau danh từ (theo báo cáo / để đảm bảo trật tự)',
  'auf + A + hin': 'dựa trên, ngay sau khi có (+ Akkusativ)',
  'von + D + an': 'kể từ mốc thời gian/điểm nào trở đi (+ Dativ)',
  'um + A + herum': 'xung quanh (+ Akkusativ)',
  'Verb + Präposition + Kasus': 'Động từ đi kèm giới từ và cách cố định',
  'Frage: wo(r)- + Präp. (Sache) / Präp. + wen/wem (Person)':
    'Câu hỏi: wo(r)- + giới từ (cho vật) / giới từ + wen/wem (cho người)',
  'Nomen/Verb/Adjektiv + Präfix/Suffix → neue Wortart mit verwandter Bedeutung':
    'Thêm tiền tố/hậu tố vào gốc từ → tạo từ loại mới có nghĩa liên quan',
  'Subjekt + Verb + Adverb + …': 'Trật tự chuẩn: Chủ ngữ + Động từ + Trạng từ + …',
  'Allerdings + Verb + Subjekt …': 'Khi đưa trạng từ (allerdings) lên vị trí 1 → đảo động từ lên vị trí 2',
  'Determiner + Nomen (die meisten Studenten)':
    'Hạn định từ đứng trước danh từ (phần lớn sinh viên)',
  'Satzadverb im Mittelfeld (Die Zahl steigt allerdings nur langsam.)':
    'Trạng từ câu đứng ở vùng giữa câu (Tuy nhiên con số chỉ tăng chậm)',
  '-ion/-tät/-ie → die': 'Từ ngoại lai đuôi -ion, -tät, -ie → giống cái (die)',
  '-ismus → der': 'Từ ngoại lai đuôi -ismus → giống đực (der)',
  '-um/-it/-iv/-eg → das': 'Từ ngoại lai đuôi -um, -it, -iv, -eg → giống trung (das)',
  'jemandem (D) von + D abraten': 'khuyên ai (D) không nên làm gì (von + D)',
  'jemandem (D) etwas (A) entziehen/untersagen': 'tước bỏ / cấm ai (D) cái gì (A)',
  'an + D scheitern': 'thất bại vì nguyên nhân gì (+ Dativ)',
  'Subjekt + Verb + … + nicht': 'Phủ định cả câu: đặt nicht ở cuối câu (trước động từ nguyên mẫu/phân từ)',
  'Subject + Verb + nicht + Adjektiv/Nomen mit Artikel':
    'Phủ định từng thành phần: đặt nicht ngay trước tính từ hoặc danh từ có mạo từ',
  'weder + X + noch + Y': 'không phải X mà cũng không phải Y',
  'kaum …, geschweige denn …': 'hầu như không …, huống chi là …',
  'be- + Verb/Nomen (transitiv/bezogen)': 'tiền tố be- tạo ngoại động từ tác động trực tiếp lên tân ngữ',
  'ver- + Verb (Prozess/Veränderung)': 'tiền tố ver- diễn tả quá trình biến đổi hoặc hoàn tất',
  'fest- + Verb (fixieren)': 'tiền tố fest- (tách) mang nghĩa cố định, xác lập rõ ràng',
  'leiden an/unter + D': 'chịu đựng căn bệnh (an + D) / hoàn cảnh khó khăn (unter + D)',
  'liegen an/in + D': 'là do nguyên nhân (an + D) / nằm trong yếu tố (in + D)',
  'sorgen für + A': 'chăm lo, đảm bảo cho (+ Akkusativ)',
  'sich sorgen um + A': 'lo lắng cho (+ Akkusativ)',
  'Bedarf an + D': 'nhu cầu khách quan, lượng cần thiết về (+ Dativ)',
  'Bedürfnis nach + D': 'nhu cầu chủ quan, mong muốn cá nhân về (+ Dativ)',
  'im Gegensatz zu + D': 'trái ngược với (+ Dativ)',
  'das Gegenteil von + D': 'điều trái ngược của (+ Dativ)',
  '(nicht) in der Lage / fähig / imstande sein, etwas zu tun':
    '(không) có khả năng / đủ năng lực làm việc gì',
  'etwas zu tun vermögen': 'có thể làm gì (văn viết trang trọng)',
  'es schaffen, etwas zu tun': 'xoay xở / thành công làm được việc gì',
};

/**
 * Tìm giải thích nghĩa tiếng Việt cho một dòng công thức (formula_de) trong khối Quy tắc:
 * 1. Tra trực tiếp từ từ điển chuẩn hóa FORMULA_GLOSS_MAP.
 * 2. Nếu chưa có, đối chiếu với danh sách từ vựng (vocabulary) và cặp dễ nhầm (patterns) của chương.
 */
export function resolveFormulaMeaning(
  line: string,
  vocabulary: WordEntry[] = [],
  patterns: ContrastSet[] = [],
): string | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  if (FORMULA_GLOSS_MAP[trimmed]) {
    return FORMULA_GLOSS_MAP[trimmed];
  }

  const low = trimmed.toLowerCase();

  for (const pat of patterns) {
    for (const variant of pat.variants) {
      if (
        variant.form.toLowerCase() === low ||
        low.includes(variant.form.toLowerCase())
      ) {
        return variant.meaning_vi;
      }
    }
  }

  for (const word of vocabulary) {
    if (
      (word.constructions ?? []).some((c) => c.toLowerCase() === low) ||
      low.includes(word.lemma.toLowerCase())
    ) {
      return word.meaning_vi;
    }
  }

  return null;
}
