import { describe, expect, it } from 'bun:test';
import {
  __contrastTestUtils,
  adjustHexForContrast,
  applyContrastAdjustmentToSlideXml,
  contrastRatio,
} from './contrast-adjustment';

describe('contrast-adjustment', () => {
  it('keeps original color when current ratio already passes', () => {
    const foreground = '222222';
    const background = 'FFFFFF';
    const next = adjustHexForContrast(foreground, background, 4.5);
    expect(next).toBe('222222');
  });

  it('adjusts light text over light background without defaulting to black/white', () => {
    const foreground = 'C5D4EA';
    const background = 'FFF0AA';
    const next = adjustHexForContrast(foreground, background, 4.5);

    expect(next).not.toBe(foreground);
    expect(next).not.toBe('000000');
    expect(next).not.toBe('FFFFFF');
    expect(contrastRatio(next, background)).toBeGreaterThanOrEqual(4.5);
  });

  it('applies contrast adjustment only for shapes with explicit solid srgb background', () => {
    const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="10" name="EligibleShape"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:solidFill><a:srgbClr val="FFF0AA"/></a:solidFill>
        </p:spPr>
        <p:txBody>
          <a:bodyPr/><a:lstStyle/>
          <a:p>
            <a:r>
              <a:rPr sz="1200"><a:solidFill><a:srgbClr val="C5D4EA"/></a:solidFill></a:rPr>
              <a:t>Texto de baixo contraste</a:t>
            </a:r>
          </a:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="11" name="OutOfScopeShape"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:gradFill rotWithShape="1">
            <a:gsLst>
              <a:gs pos="0"><a:srgbClr val="FFFFFF"/></a:gs>
              <a:gs pos="100000"><a:srgbClr val="DDDDDD"/></a:gs>
            </a:gsLst>
          </a:gradFill>
        </p:spPr>
        <p:txBody>
          <a:bodyPr/><a:lstStyle/>
          <a:p>
            <a:r>
              <a:rPr sz="1200"><a:solidFill><a:srgbClr val="C5D4EA"/></a:solidFill></a:rPr>
              <a:t>Texto em gradiente deve ficar igual</a:t>
            </a:r>
          </a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`;

    const result = applyContrastAdjustmentToSlideXml(slideXml);
    const eligibleColor = result.match(
      /name="EligibleShape"[\s\S]*?<a:rPr[^>]*>\s*<a:solidFill><a:srgbClr val="([0-9A-F]{6})"/,
    )?.[1];
    const outOfScopeColor = result.match(
      /name="OutOfScopeShape"[\s\S]*?<a:rPr[^>]*>\s*<a:solidFill><a:srgbClr val="([0-9A-F]{6})"/,
    )?.[1];
    const unchangedColorsCount = result.match(/val="C5D4EA"/g)?.length ?? 0;

    expect(eligibleColor).toBeDefined();
    expect(eligibleColor).not.toBe('C5D4EA');
    expect(outOfScopeColor).toBe('C5D4EA');
    expect(unchangedColorsCount).toBe(1);
  });

  it('classifies large text from size and bold', () => {
    expect(__contrastTestUtils.isLargeText('<a:rPr sz="1800"/>')).toBe(true);
    expect(__contrastTestUtils.isLargeText('<a:rPr sz="1400" b="1"/>')).toBe(true);
    expect(__contrastTestUtils.isLargeText('<a:rPr sz="1399" b="1"/>')).toBe(false);
  });
});
