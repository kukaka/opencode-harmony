import { SkillItem, skillMatches } from '../domain/Skills';
import { HarmonyColors as C } from '../presentation/HarmonyColors';

@Component
export struct SkillMentionPanel {
  @Prop skills: SkillItem[] = [];
  @Prop query: string = '';
  @Prop loading: boolean = false;
  @Prop loaded: boolean = false;
  @Prop error: string = '';
  onSelect: (item: SkillItem) => void = (): void => {};
  onRefresh: () => void = (): void => {};

  private matches(): SkillItem[] { return skillMatches(this.skills, this.query); }
  private listHeight(): number { return Math.min(208, Math.max(52, this.matches().length * 52)); }

  build() {
    Column({ space: 0 }) {
      Row({ space: 6 }) {
        SymbolGlyph($r('sys.symbol.doc_text')).fontSize(13).fontColor([C.accent])
        Text('技能').fontSize(12).fontFamily('monospace').letterSpacing(0.8).fontColor(C.secondary)
        Text(this.query ? '@' + this.query : '选择后插入 @技能 ID').fontSize(12).fontColor(C.muted).layoutWeight(1)
          .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis })
        Text(this.loading ? '读取中…' : '刷新').fontSize(12).fontColor(this.loading ? C.muted : C.accent)
          .padding({ left: 8, right: 4, top: 6, bottom: 6 })
          .enabled(!this.loading).onClick(() => { if (!this.loading) { this.onRefresh(); } })
      }.width('100%').padding({ left: 12, right: 8, top: 5, bottom: 3 })
      Divider().color(C.separator)
      if (this.error && !this.skills.length) {
        Row({ space: 8 }) {
          Text(this.error).fontSize(13).fontColor(C.warning).layoutWeight(1)
          Text('重试').fontSize(13).fontColor(C.accent).padding({ left: 8, right: 8, top: 8, bottom: 8 })
            .enabled(!this.loading).onClick(() => { if (!this.loading) { this.onRefresh(); } })
        }.width('100%').padding({ left: 12, right: 8, top: 4, bottom: 4 })
      } else if (this.loading && !this.skills.length) {
        Text('正在读取服务器技能…').fontSize(13).fontColor(C.muted).width('100%').padding({ left: 12, right: 12, top: 12, bottom: 12 })
      } else if (!this.matches().length) {
        Text(this.skills.length ? '没有匹配的技能，继续输入可精确筛选。' : this.loaded ? '服务器上还没有可用技能。' : '输入技能名称开始筛选。')
          .fontSize(13).lineHeight(20).fontColor(C.muted).width('100%').padding({ left: 12, right: 12, top: 10, bottom: 10 })
      } else {
        List({ space: 0 }) {
          ForEach(this.matches(), (item: SkillItem) => {
            ListItem() {
              Row({ space: 10 }) {
                Stack() {
                  SymbolGlyph($r('sys.symbol.doc_text')).fontSize(15).fontColor([C.accent])
                }.width(26).height(26).backgroundColor(C.accent_soft).borderRadius(7)
                Column({ space: 2 }) {
                  Text(item.name || item.id).fontSize(14).fontWeight(FontWeight.Medium).fontColor(C.text).width('100%')
                    .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis })
                  Text('@' + item.id + (item.description ? ' · ' + item.description : '')).fontSize(12).fontColor(C.muted).width('100%')
                    .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis })
                }.layoutWeight(1).alignItems(HorizontalAlign.Start)
                if (!item.autoinvoke) { Text('手动').fontSize(10).fontColor(C.secondary).padding({ left: 5, right: 5, top: 2, bottom: 2 })
                  .backgroundColor(C.field).borderRadius(4) }
              }.width('100%').height(52).padding({ left: 12, right: 12 })
                .accessibilityText('插入技能 ' + item.id)
                .onClick(() => { this.onSelect(item); })
            }
          }, (item: SkillItem) => item.id + item.name + item.description + String(item.autoinvoke))
        }.height(this.listHeight()).width('100%').scrollBar(BarState.Auto)
      }
    }.id('skill-mention').width('100%').backgroundColor(C.glass_strong)
      .border({ width: 1, color: C.glass_stroke }).borderRadius(18).clip(true)
  }
}
