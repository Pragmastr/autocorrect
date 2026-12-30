/*
 * Автокорректор — словари автозамены опечаток.
 * Русские и английские частые опечатки: ключ — как написано, значение — как правильно.
 * В словарь входят ТОЛЬКО заведомо неверные написания (не настоящие слова),
 * минимальная длина ключа — 3 символа, чтобы не мешать набору более длинных слов.
 */
var AC_DICT = (function () {
  'use strict';

  var RU = {
    // привет / общение
    'превет': 'привет', 'превед': 'привет', 'привте': 'привет',
    'приывет': 'привет', 'привеет': 'привет',
    'здраствуйте': 'здравствуйте', 'здраствуй': 'здравствуй',
    'извени': 'извини', 'извените': 'извините', 'прастите': 'простите',
    'спасиба': 'спасибо', 'спосибо': 'спасибо', 'спосиба': 'спасибо', 'спасбо': 'спасибо',
    'пожалуста': 'пожалуйста', 'пажалуста': 'пожалуйста',

    // разговорные сокращения
    'конешно': 'конечно', 'канешно': 'конечно', 'канешна': 'конечно', 'кончно': 'конечно',
    'щас': 'сейчас', 'щяс': 'сейчас', 'сечас': 'сейчас', 'сичас': 'сейчас',
    'токо': 'только', 'толко': 'только', 'тлько': 'только',
    'вобщем': 'в общем', 'вообщем': 'в общем',
    'вапще': 'вообще', 'ваще': 'вообще', 'воще': 'вообще', 'вабще': 'вообще',
    'ищо': 'ещё', 'ищто': 'ещё', 'исчо': 'ещё',
    'кароч': 'короче', 'кароче': 'короче',
    'ландно': 'ладно',
    'незнаю': 'не знаю', 'незнаешь': 'не знаешь', 'незнает': 'не знает', 'незнаем': 'не знаем',
    'нравица': 'нравится', 'нравицца': 'нравится', 'хочца': 'хочется',
    'кстат': 'кстати',

    // классические орфографические ошибки
    'придти': 'прийти',
    'будующее': 'будущее', 'будующая': 'будущая',
    'агенство': 'агентство',
    'инциндент': 'инцидент',
    'координально': 'кардинально',
    'апонент': 'оппонент',
    'руский': 'русский',
    'фаил': 'файл',
    'адресс': 'адрес',
    'безплатно': 'бесплатно',
    'програма': 'программа', 'праграмма': 'программа',
    'регестрация': 'регистрация',
    'старница': 'страница',
    'прилложение': 'приложение', 'предиложение': 'предложение',
    'колега': 'коллега',
    'зделать': 'сделать', 'зделал': 'сделал', 'зделала': 'сделала',
    'зделано': 'сделано', 'зделай': 'сделай', 'зделаю': 'сделаю', 'зделаешь': 'сделаешь',
    'сдесь': 'здесь', 'здес': 'здесь',
    'извесный': 'известный',
    'слышить': 'слышать', 'видить': 'видеть', 'обидить': 'обидеть', 'зависить': 'зависеть',
    'раскажи': 'расскажи',

    // частые опечатки в бытовых словах
    'ашипка': 'ошибка', 'ошыбка': 'ошибка', 'ошипка': 'ошибка',
    'вопрс': 'вопрос', 'вапрос': 'вопрос',
    'атвет': 'ответ',
    'компьтер': 'компьютер', 'компютер': 'компьютер', 'кампьютер': 'компьютер',
    'таелефон': 'телефон', 'телфон': 'телефон',
    'севодня': 'сегодня', 'сиводня': 'сегодня', 'сёдня': 'сегодня', 'седня': 'сегодня',
    'завтро': 'завтра', 'зватро': 'завтра',
    'пасле': 'после',
    'гарод': 'город',
    'машына': 'машина',
    'денги': 'деньги', 'диньги': 'деньги',
    'саит': 'сайт',
    'скачат': 'скачать',
    'меяц': 'месяц',
    'менута': 'минута',
    'пица': 'пицца',
    'чилавек': 'человек', 'чиловек': 'человек', 'челаек': 'человек',
    'луди': 'люди',
    'ребонок': 'ребенок',
    'сямья': 'семья',
    'дург': 'друг', 'друк': 'друг',
    'любов': 'любовь',
    'счасте': 'счастье', 'сщастье': 'счастье',
    'празник': 'праздник',
    'рбота': 'работа', 'раота': 'работа', 'роботает': 'работает',
    'иея': 'идея',
    'задча': 'задача',
    'сматреть': 'смотреть', 'смортеть': 'смотреть',
    'чидать': 'читать',
    'атправить': 'отправить', 'атправлю': 'отправлю',
    'дилаю': 'делаю', 'дилаешь': 'делаешь', 'дилает': 'делает', 'дилают': 'делают',
    'панимаю': 'понимаю', 'панемаю': 'понимаю', 'панимаешь': 'понимаешь', 'панимают': 'понимают',
    'хачу': 'хочу', 'хочю': 'хочу',
    'скозать': 'сказать', 'скзать': 'сказать',
    'нописать': 'написать', 'нописал': 'написал', 'нопиши': 'напиши',
    'пазвонить': 'позвонить', 'пазвони': 'позвони',
    'обизательно': 'обязательно', 'обезательно': 'обязательно',
    'вримя': 'время', 'врямя': 'время',
    'втсреча': 'встреча', 'встерча': 'встреча',
    'втсретимся': 'встретимся', 'встетимся': 'встретимся',
    'кагда': 'когда', 'кокда': 'когда',
    'патом': 'потом',
    'штобы': 'чтобы', 'чтбы': 'чтобы', 'штоб': 'чтобы',
    'есле': 'если', 'исли': 'если',
    'пака': 'пока',
    'харашо': 'хорошо', 'харошо': 'хорошо', 'хоршо': 'хорошо',
    'плхо': 'плохо', 'плхой': 'плохой',
    'собщение': 'сообщение', 'сабщение': 'сообщение',
    'адинацать': 'одиннадцать',
    'интерестно': 'интересно', 'интресно': 'интересно', 'интиресно': 'интересно',

    // дефисные написания
    'почемуто': 'почему-то', 'какнибудь': 'как-нибудь', 'както': 'как-то',
    'чтоли': 'что ли', 'врятли': 'вряд ли', 'какраз': 'как раз',
    'помоему': 'по-моему', 'потвоему': 'по-твоему', 'попрежнему': 'по-прежнему'
  };

  var EN = {
    // перестановки соседних букв
    'teh': 'the', 'hte': 'the', 'adn': 'and', 'taht': 'that', 'thta': 'that',
    'waht': 'what', 'wath': 'what', 'yuo': 'you', 'jsut': 'just', 'tihs': 'this',
    'thier': 'their', 'freind': 'friend', 'freinds': 'friends',
    'freindly': 'friendly', 'liek': 'like', 'siad': 'said', 'thansk': 'thanks',
    'hlep': 'help', 'htese': 'these', 'knwo': 'know', 'wnat': 'want',
    'gonig': 'going', 'doign': 'doing', 'everythign': 'everything',

    // классические орфографические ошибки
    'recieve': 'receive', 'recieved': 'received', 'recieves': 'receives', 'recieving': 'receiving',
    'beleive': 'believe', 'beleived': 'believed', 'beleives': 'believes', 'belive': 'believe',
    'acheive': 'achieve', 'acheived': 'achieved',
    'definately': 'definitely', 'definatly': 'definitely',
    'seperate': 'separate', 'seperated': 'separated',
    'occured': 'occurred', 'occurence': 'occurrence',
    'wich': 'which', 'whitch': 'which',
    'adress': 'address',
    'tomorow': 'tomorrow', 'tommorow': 'tomorrow', 'tommorrow': 'tomorrow',
    'becuase': 'because', 'becasue': 'because', 'beacuse': 'because',
    'dont': "don't", 'doesnt': "doesn't", 'didnt': "didn't", 'isnt': "isn't",
    'arent': "aren't", 'wasnt': "wasn't", 'werent': "weren't",
    'couldnt': "couldn't", 'wouldnt': "wouldn't", 'shouldnt': "shouldn't",
    'havent': "haven't", 'hasnt': "hasn't", 'hadnt': "hadn't", 'ive': "I've",
    'comming': 'coming',
    'buisness': 'business',
    'untill': 'until',
    'alot': 'a lot',
    'neccessary': 'necessary', 'neccesary': 'necessary',
    'accross': 'across',
    'basicly': 'basically',
    'calender': 'calendar',
    'collegue': 'colleague',
    'commited': 'committed',
    'concious': 'conscious',
    'dilemna': 'dilemma',
    'enviroment': 'environment',
    'existance': 'existence',
    'familar': 'familiar',
    'finaly': 'finally',
    'fourty': 'forty',
    'gaurd': 'guard', 'gaurantee': 'guarantee',
    'goverment': 'government', 'govenment': 'government',
    'immediatly': 'immediately',
    'independant': 'independent',
    'intresting': 'interesting', 'intrest': 'interest',
    'jelous': 'jealous',
    'liason': 'liaison',
    'libary': 'library',
    'lisence': 'license',
    'maintainance': 'maintenance',
    'managment': 'management',
    'millenium': 'millennium',
    'occassion': 'occasion', 'occassionally': 'occasionally',
    'personel': 'personnel',
    'posession': 'possession', 'possesion': 'possession',
    'practicaly': 'practically',
    'questionaire': 'questionnaire',
    'refered': 'referred',
    'relevent': 'relevant',
    'religous': 'religious',
    'remeber': 'remember', 'rember': 'remember',
    'restaraunt': 'restaurant', 'resturant': 'restaurant',
    'sacrafice': 'sacrifice',
    'similer': 'similar',
    'sincerly': 'sincerely',
    'speach': 'speech',
    'succesful': 'successful', 'sucessful': 'successful', 'sucess': 'success',
    'supress': 'suppress',
    'suprise': 'surprise', 'suprised': 'surprised', 'suprising': 'surprising',
    'tounge': 'tongue',
    'tryed': 'tried',
    'unfortunatly': 'unfortunately',
    'unneccessary': 'unnecessary',
    'usualy': 'usually',
    'wierd': 'weird',
    'writting': 'writing',
    'yeild': 'yield',
    'ther': 'there',
    'choise': 'choice',
    'dissapear': 'disappear',
    'foriegn': 'foreign',
    'greatful': 'grateful',
    'knowlege': 'knowledge',
    'recomend': 'recommend',
    'shedule': 'schedule',
    'trully': 'truly',
    'usefull': 'useful',
    'embarassed': 'embarrassed', 'embarassing': 'embarrassing'
  };

  // Общий словарь
  var ALL = {};
  var k;
  for (k in RU) { if (Object.prototype.hasOwnProperty.call(RU, k)) ALL[k] = RU[k]; }
  for (k in EN) { if (Object.prototype.hasOwnProperty.call(EN, k)) ALL[k] = EN[k]; }

  // «Проверенные» правильные слова: используются для спасения слов,
  // набранных в неправильной раскладке (ghbdtn → привет) или со смешанными буквами.
  function goodTokens(map) {
    var set = new Set();
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i++) {
      var value = String(map[keys[i]]);
      var tokens = value.split(/\s+/);
      for (var j = 0; j < tokens.length; j++) {
        var clean = tokens[j].replace(/['’]/g, '').toLowerCase();
        if (clean.length >= 3) set.add(clean);
      }
    }
    return set;
  }

  var KNOWN_GOOD_RU = goodTokens(RU);
  var KNOWN_GOOD_EN = goodTokens(EN);

  return {
    ru: RU,
    en: EN,
    all: ALL,
    knownGoodRu: KNOWN_GOOD_RU,
    knownGoodEn: KNOWN_GOOD_EN
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AC_DICT;
}
