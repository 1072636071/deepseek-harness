/** Locale bundles for the compaction threshold settings row. */

import type { SettingsFormLabels } from '@deepseek-ai/dsh-client-ui-primitives/client'

/** Locale keys the row renders. */
export type CompactionThresholdLocaleKey =
  | 'title' | 'description'
  | 'ratio' | 'ratioHint' | 'ratioPlaceholder' | 'ratioInvalid'
  | 'maxTokens' | 'maxTokensHint' | 'maxTokensPlaceholder' | 'maxTokensInvalid'
  | 'overridden' | 'reset' | 'readOnly' | 'unavailable'
  | 'save' | 'saving' | 'saveFailed'

/** English copy. */
export const en: Record<CompactionThresholdLocaleKey, string> = {
  title: 'Compaction threshold',
  description: 'Decide how early a long conversation is condensed.',
  ratio: 'Window ratio',
  ratioHint: 'Fraction of the model window that may fill before compaction triggers. Values above 1 are rejected.',
  ratioPlaceholder: 'Leave blank to leave unset',
  ratioInvalid: 'Enter a number greater than 0 and at most 1, or leave blank to leave it unset.',
  maxTokens: 'Maximum tokens',
  maxTokensHint: 'Absolute trigger point in tokens, so a large window starts compacting sooner.',
  maxTokensPlaceholder: 'Leave blank to leave unset',
  maxTokensInvalid: 'Enter a whole number of at least 1, or leave blank to leave it unset.',
  overridden: 'Overridden',
  reset: 'Reset to unset',
  readOnly: 'This deployment stores settings read-only.',
  unavailable: 'This plugin is not loaded, so it cannot be configured right now.',
  save: 'Save',
  saving: 'Saving…',
  saveFailed: 'The deployment did not accept these values; they were left for you to correct.',
}

/** Simplified Chinese copy. */
export const zh: Record<CompactionThresholdLocaleKey, string> = {
  title: '压缩阈值',
  description: '决定长会话多早开始被压缩。',
  ratio: '窗口比例',
  ratioHint: '在触发压缩之前允许占满模型窗口的比例。大于 1 的值会被拒绝。',
  ratioPlaceholder: '留空即保持未设置',
  ratioInvalid: '请填大于 0 且不超过 1 的数字；留空表示不设置。',
  maxTokens: '最大 token 数',
  maxTokensHint: '以 token 计的绝对触发点，让大窗口更早开始压缩。',
  maxTokensPlaceholder: '留空即保持未设置',
  maxTokensInvalid: '请填不小于 1 的整数；留空表示不设置。',
  overridden: '已覆盖',
  reset: '恢复未设置',
  readOnly: '本部署的设置为只读。',
  unavailable: '该插件当前未加载，暂时无法配置。',
  save: '保存',
  saving: '保存中…',
  saveFailed: '本部署没有接受这些值，已保留供你修改。',
}

/**
 * The form frame's copy, read from this row's dictionary.
 * @param t - the row's locale reader.
 * @returns the labels the shared settings form renders.
 */
export function formLabels(t: (key: CompactionThresholdLocaleKey) => string): SettingsFormLabels {
  return { unavailable: t('unavailable'), readOnly: t('readOnly'), saveFailed: t('saveFailed'), save: t('save'), saving: t('saving') }
}

/** Japanese copy, checked against the English keys. */
export const ja = {
  'title': '圧縮しきい値',
  'description': '長い会話をどれだけ早く要約するかを決めます。',
  'ratio': 'ウィンドウ比率',
  'ratioHint': '圧縮が始まる前に埋まってよいモデルウィンドウの割合。1 を超える値は拒否されます。',
  'ratioPlaceholder': '空欄のままにすると未設定になります',
  'ratioInvalid': '0 より大きく 1 以下の数値を入力するか、空欄のままにして未設定にしてください。',
  'maxTokens': '最大トークン数',
  'maxTokensHint': 'トークン単位の絶対的な開始点。大きなウィンドウでも早く圧縮が始まります。',
  'maxTokensPlaceholder': '空欄のままにすると未設定になります',
  'maxTokensInvalid': '1 以上の整数を入力するか、空欄のままにして未設定にしてください。',
  'overridden': '上書き済み',
  'reset': '未設定に戻す',
  'readOnly': 'このデプロイメントでは設定は読み取り専用で保存されます。',
  'unavailable': 'このプラグインは読み込まれていないため、現在設定できません。',
  'save': '保存',
  'saving': '保存中…',
  'saveFailed': 'デプロイがこれらの値を受け付けませんでした。修正のために残されています。',
} satisfies Record<keyof typeof en, string>

/** Spanish dictionary, checked against the English keys. */
export const es = {
  title: 'Umbral de compactación',
  description: 'Decida con cuánta antelación se condensa una conversación larga.',
  ratio: 'Proporción de la ventana',
  ratioHint: 'Fracción de la ventana del modelo que puede llenarse antes de que se active la compactación. Los valores superiores a 1 se rechazan.',
  ratioPlaceholder: 'Déjelo en blanco para no definirlo',
  ratioInvalid: 'Introduzca un número mayor que 0 y como máximo 1, o déjelo en blanco para no definirlo.',
  maxTokens: 'Tokens máximos',
  maxTokensHint: 'Punto de activación absoluto en tokens, para que una ventana grande empiece a compactar antes.',
  maxTokensPlaceholder: 'Déjelo en blanco para no definirlo',
  maxTokensInvalid: 'Introduzca un número entero de al menos 1, o déjelo en blanco para no definirlo.',
  overridden: 'Anulado',
  reset: 'Restablecer a no definido',
  readOnly: 'Esta implementación almacena configuraciones de solo lectura.',
  unavailable: 'Este complemento no está cargado, por lo que no se puede configurar en este momento.',
  save: 'Guardar',
  saving: 'Guardando…',
  saveFailed: 'El despliegue no aceptó estos valores; quedaron para que usted los corrigiera.',
} satisfies Record<keyof typeof en, string>

/** French dictionary, checked against the English keys. */
export const fr = {
  title: 'Seuil de compactage',
  description: 'Décidez à quel point une longue conversation est condensée tôt.',
  ratio: 'Proportion de la fenêtre',
  ratioHint: 'Fraction de la fenêtre du modèle qui peut se remplir avant le déclenchement du compactage. Les valeurs supérieures à 1 sont refusées.',
  ratioPlaceholder: 'Laissez vide pour ne pas définir',
  ratioInvalid: 'Saisissez un nombre supérieur à 0 et au plus 1, ou laissez vide pour ne pas le définir.',
  maxTokens: 'Jetons maximum',
  maxTokensHint: "Point de déclenchement absolu en jetons, pour qu'une grande fenêtre compacte plus tôt.",
  maxTokensPlaceholder: 'Laissez vide pour ne pas définir',
  maxTokensInvalid: "Saisissez un nombre entier d'au moins 1, ou laissez vide pour ne pas le définir.",
  overridden: 'Remplacé',
  reset: 'Rétablir non défini',
  readOnly: 'Ce déploiement stocke les paramètres en lecture seule.',
  unavailable: "Ce plugin n'est pas chargé, il ne peut donc pas être configuré pour le moment.",
  save: 'Enregistrer',
  saving: 'Sauvegarde…',
  saveFailed: "Le déploiement n'a pas accepté ces valeurs ; ils vous ont été laissés à corriger.",
} satisfies Record<keyof typeof en, string>

/** German dictionary, checked against the English keys. */
export const de = {
  title: 'Komprimierungsschwelle',
  description: 'Legen Sie fest, wie früh ein langes Gespräch verdichtet wird.',
  ratio: 'Fensteranteil',
  ratioHint: 'Anteil des Modellfensters, der sich füllen darf, bevor die Komprimierung ausgelöst wird. Werte über 1 werden abgelehnt.',
  ratioPlaceholder: 'Leer lassen, um nicht zu setzen',
  ratioInvalid: 'Geben Sie eine Zahl größer als 0 und höchstens 1 ein oder lassen Sie das Feld leer, um nichts zu setzen.',
  maxTokens: 'Maximale Token',
  maxTokensHint: 'Absoluter Auslösepunkt in Token, damit ein großes Fenster früher komprimiert.',
  maxTokensPlaceholder: 'Leer lassen, um nicht zu setzen',
  maxTokensInvalid: 'Geben Sie eine ganze Zahl von mindestens 1 ein oder lassen Sie das Feld leer, um nichts zu setzen.',
  overridden: 'Überschrieben',
  reset: 'Auf nicht gesetzt zurücksetzen',
  readOnly: 'Diese Bereitstellung speichert Einstellungen schreibgeschützt.',
  unavailable: 'Dieses Plugin ist nicht geladen und kann daher derzeit nicht konfiguriert werden.',
  save: 'Speichern',
  saving: 'Speichern…',
  saveFailed: 'Die Bereitstellung hat diese Werte nicht akzeptiert. Sie mussten sie korrigieren.',
} satisfies Record<keyof typeof en, string>

/** Russian dictionary, checked against the English keys. */
export const ru = {
  title: 'Порог сжатия',
  description: 'Определите, насколько рано длинный разговор сворачивается.',
  ratio: 'Доля окна',
  ratioHint: 'Доля окна модели, которая может заполниться до запуска сжатия. Значения больше 1 отклоняются.',
  ratioPlaceholder: 'Оставьте пустым, чтобы не задавать',
  ratioInvalid: 'Введите число больше 0 и не больше 1 или оставьте поле пустым, чтобы не задавать.',
  maxTokens: 'Максимум токенов',
  maxTokensHint: 'Абсолютная точка запуска в токенах, чтобы большое окно начинало сжиматься раньше.',
  maxTokensPlaceholder: 'Оставьте пустым, чтобы не задавать',
  maxTokensInvalid: 'Введите целое число не меньше 1 или оставьте поле пустым, чтобы не задавать.',
  overridden: 'Переопределено',
  reset: 'Сбросить в не задано',
  readOnly: 'В этом развертывании параметры сохраняются только для чтения.',
  unavailable: 'Этот плагин не загружен, поэтому его невозможно настроить прямо сейчас.',
  save: 'Сохранить',
  saving: 'Сохранение…',
  saveFailed: 'Развертывание не приняло эти значения; их оставили вам на исправление.',
} satisfies Record<keyof typeof en, string>

/** Portuguese dictionary, checked against the English keys. */
export const pt = {
  title: 'Limite de compactação',
  description: 'Decida com quanta antecedência uma conversa longa é condensada.',
  ratio: 'Proporção da janela',
  ratioHint: 'Fração da janela do modelo que pode ser preenchida antes de a compactação disparar. Valores acima de 1 são rejeitados.',
  ratioPlaceholder: 'Deixe em branco para não definir',
  ratioInvalid: 'Insira um número maior que 0 e no máximo 1, ou deixe em branco para não definir.',
  maxTokens: 'Tokens máximos',
  maxTokensHint: 'Ponto de disparo absoluto em tokens, para que uma janela grande comece a compactar mais cedo.',
  maxTokensPlaceholder: 'Deixe em branco para não definir',
  maxTokensInvalid: 'Insira um número inteiro de pelo menos 1, ou deixe em branco para não definir.',
  overridden: 'Substituído',
  reset: 'Redefinir para não definido',
  readOnly: 'Esta implantação armazena configurações somente leitura.',
  unavailable: 'Este plugin não está carregado, portanto não pode ser configurado agora.',
  save: 'Salvar',
  saving: 'Salvando…',
  saveFailed: 'A implantação não aceitou esses valores; eles foram deixados para você corrigir.',
} satisfies Record<keyof typeof en, string>
