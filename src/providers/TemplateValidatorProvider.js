/**
 * 模板验证器提供者实现
 * 基于配置驱动验证器实现ITemplateValidator接口
 */

import { ITemplateValidator } from '../interfaces/ITemplateValidator.js';
import { SimpleValidator } from '../utils/SimpleValidator.js';

/**
 * 基于配置驱动验证器的模板验证器提供者
 */
export class TemplateValidatorProvider extends ITemplateValidator {
  constructor() {
    super();
    this.validator = new SimpleValidator();
  }

  /**
   * 验证模板
   */
  async validateTemplate(template) {
    return this.validator.validateTemplate(template);
  }

  /**
   * 快速验证模板
   */
  quickValidateTemplate(template) {
    return this.validator.quickValidateTemplate(template);
  }

  /**
   * 获取模板摘要
   */
  getTemplateSummary(template) {
    return this.validator.getTemplateSummary(template);
  }

  /**
   * 获取支持的结构类型
   */
  getSupportedStructureTypes() {
    return this.validator.getSupportedStructureTypes();
  }

  /**
   * 获取结构类型验证配置
   */
  getStructureTypeConfig(structureType) {
    return this.validator.getStructureTypeConfig(structureType);
  }

  /**
   * 验证模板实例化参数
   */
  async validateTemplateInstance(template, instanceParams) {
    // 合并布局参数
    const layoutParams = { ...template.layout_params };

    // 应用实例化参数
    if (instanceParams.layout_params) {
      Object.assign(layoutParams, instanceParams.layout_params);
    }

    const errors = [];
    const required = template.instantiation_params?.required || [];

    // 检查必需参数
    for (const param of required) {
      if (!instanceParams[param] && !template.layout_params[param]) {
        errors.push(`缺少必需参数: ${param}`);
      }
    }

    // 检查布局参数约束
    if (template.validation_rules && instanceParams.layout_params) {
      this.applyValidationRules(template, instanceParams.layout_params, errors);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 应用验证规则
   */
  applyValidationRules(template, layoutParams, errors) {
    const rules = template.validation_rules;

    if (!rules) return;

    // 跨高比检查（桁架）
    if (rules.aspect_ratio_range && layoutParams.span && layoutParams.height1) {
      const aspectRatio = layoutParams.span / layoutParams.height1;
      const [min, max] = rules.aspect_ratio_range;
      if (aspectRatio < min || aspectRatio > max) {
        errors.push(`跨高比 ${aspectRatio.toFixed(1)} 超出范围 [${min}, ${max}]`);
      }
    }

    // 面长检查（桁架）
    if (rules.panel_length_range && layoutParams.span && layoutParams.numPanels) {
      const panelLength = layoutParams.span / layoutParams.numPanels;
      const [min, max] = rules.panel_length_range;
      if (panelLength < min || panelLength > max) {
        errors.push(`面长 ${panelLength.toFixed(0)}mm 超出范围 [${min}, ${max}]mm`);
      }
    }

    // 立柱间距检查（墙）
    if (rules.stud_spacing_range && layoutParams.studSpacing) {
      const [min, max] = rules.stud_spacing_range;
      if (layoutParams.studSpacing < min || layoutParams.studSpacing > max) {
        errors.push(`立柱间距 ${layoutParams.studSpacing}mm 超出范围 [${min}, ${max}]mm`);
      }
    }

    // 墙高检查（墙）
    if (rules.wall_height_range && layoutParams.height) {
      const [min, max] = rules.wall_height_range;
      if (layoutParams.height < min || layoutParams.height > max) {
        errors.push(`墙高 ${layoutParams.height}mm 超出范围 [${min}, ${max}]mm`);
      }
    }
  }

  /**
   * 清除验证缓存
   */
  clearCache() {
    this.validator.clearCache();
  }

  /**
   * 获取验证器元数据
   */
  getValidatorMetadata() {
    return {
      name: 'ConfigurableTemplateValidator',
      version: '2.0.0',
      description: '基于配置驱动的模板验证器',
      capabilities: [
        'config_driven_validation',
        'extensible_structure_types',
        'parameter_constraints',
        'member_configuration_validation',
        'validation_rules',
        'caching'
      ],
      supportedStructureTypes: this.getSupportedStructureTypes()
    };
  }

  /**
   * 更新验证器schema
   */
  updateSchema(newSchema) {
    // ConfigurableTemplateValidator已被移除，这里简化处理
    console.warn('updateSchema功能已简化，使用SimpleValidator');
    this.validator = new SimpleValidator();
  }

  /**
   * 批量验证模板
   */
  async validateTemplates(templates) {
    const results = [];
    for (const template of templates) {
      try {
        const result = await this.validateTemplate(template);
        results.push({
          templateId: template.template_id || 'unknown',
          ...result
        });
      } catch (error) {
        results.push({
          templateId: template.template_id || 'unknown',
          valid: false,
          errors: [`验证过程中发生错误: ${error.message}`],
          warnings: []
        });
      }
    }
    return results;
  }

  /**
   * 获取验证统计信息
   */
  getValidationStats() {
    // 这里可以扩展以收集更详细的统计信息
    return {
      cacheSize: this.validator.cache?.size || 0,
      supportedStructureTypes: this.getSupportedStructureTypes().length,
      validatorType: 'Configurable'
    };
  }
}