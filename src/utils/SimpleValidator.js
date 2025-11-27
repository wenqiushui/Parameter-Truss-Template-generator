/**
 * 简化的模板验证器
 * 为了解决JSON导入问题而创建的简化版本
 */

/**
 * 简化的模板验证器类
 */
export class SimpleValidator {
  constructor() {
    this.cache = new Map();
  }

  /**
   * 验证模板是否符合schema
   * @param {Object} template - 模板对象
   * @returns {Promise<Object>} {valid: boolean, errors: string[], warnings: string[]}
   */
  async validateTemplate(template) {
    const errors = [];
    const warnings = [];
    const cacheKey = this.generateCacheKey(template);

    // 检查缓存
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    try {
      // 1. 验证基础字段
      this.validateBasicFields(template, errors);

      // 2. 验证结构类型
      const structureType = template.layout_config?.structure_type;
      if (!structureType) {
        errors.push('layout_config.structure_type 不能为空');
      } else if (!['truss', 'wall'].includes(structureType)) {
        errors.push('layout_config.structure_type 必须是 "truss" 或 "wall"');
      }

      // 3. 验证结构类型特定参数
      if (structureType === 'truss') {
        this.validateTrussParams(template, errors, warnings);
      } else if (structureType === 'wall') {
        this.validateWallParams(template, errors, warnings);
      }

      // 4. 验证杆件配置
      this.validateMemberConfigs(template, errors);

      const result = {
        valid: errors.length === 0,
        errors,
        warnings
      };

      // 缓存结果
      this.cache.set(cacheKey, result);
      return result;

    } catch (error) {
      return {
        valid: false,
        errors: [`验证过程中发生错误: ${error.message}`],
        warnings
      };
    }
  }

  /**
   * 验证基础字段
   */
  validateBasicFields(template, errors) {
    if (!template.template_id) {
      errors.push('缺少必需字段: template_id');
    }

    if (!template.metadata) {
      errors.push('缺少必需字段: metadata');
    } else {
      if (!template.metadata.name) {
        errors.push('缺少必需字段: metadata.name');
      }
      if (!template.metadata.version) {
        errors.push('缺少必需字段: metadata.version');
      }
    }

    if (!template.layout_config) {
      errors.push('缺少必需字段: layout_config');
    }

    if (!template.member_configs) {
      errors.push('缺少必需字段: member_configs');
    }
  }

  /**
   * 验证桁架参数
   */
  validateTrussParams(template, errors, warnings) {
    const params = template.layout_params || {};

    if (!params.span || typeof params.span !== 'number' || params.span <= 0) {
      errors.push('layout_params.span 必须是正数');
    }

    if (!params.numPanels || typeof params.numPanels !== 'number' || params.numPanels < 1) {
      errors.push('layout_params.numPanels 必须是正整数');
    }

    // 验证必需杆件类型
    const requiredTrussMembers = ['TOP_CHORD', 'BOTTOM_CHORD', 'WEB_DIAGONAL'];
    if (template.member_configs) {
      requiredTrussMembers.forEach(memberType => {
        if (!template.member_configs[memberType]) {
          errors.push(`桁架结构缺少必需杆件类型: ${memberType}`);
        }
      });
    }

    // 跨高比检查
    if (params.span && params.height1) {
      const aspectRatio = params.span / params.height1;
      if (aspectRatio < 4 || aspectRatio > 20) {
        warnings.push(`跨高比 ${aspectRatio.toFixed(1)} 可能超出合理范围 [4, 20]`);
      }
    }

    // 面长检查
    if (params.span && params.numPanels) {
      const panelLength = params.span / params.numPanels;
      if (panelLength < 200 || panelLength > 2000) {
        warnings.push(`面长 ${panelLength.toFixed(0)}mm 可能超出合理范围 [200, 2000]mm`);
      }
    }
  }

  /**
   * 验证墙体参数
   */
  validateWallParams(template, errors, warnings) {
    const params = template.layout_params || {};

    if (!params.width || typeof params.width !== 'number' || params.width <= 0) {
      errors.push('layout_params.width 必须是正数');
    }

    if (!params.height || typeof params.height !== 'number' || params.height <= 0) {
      errors.push('layout_params.height 必须是正数');
    }

    // 验证必需杆件类型
    const requiredWallMembers = ['BOTTOM_TRACK', 'TOP_TRACK', 'FIELD_STUD'];
    if (template.member_configs) {
      requiredWallMembers.forEach(memberType => {
        if (!template.member_configs[memberType]) {
          errors.push(`墙体结构缺少必需杆件类型: ${memberType}`);
        }
      });
    }

    // 立柱间距检查
    if (params.studSpacing) {
      if (params.studSpacing < 300 || params.studSpacing > 600) {
        warnings.push(`立柱间距 ${params.studSpacing}mm 可能超出合理范围 [300, 600]mm`);
      }
    }

    // 墙高检查
    if (params.height) {
      if (params.height < 2000 || params.height > 5000) {
        warnings.push(`墙高 ${params.height}mm 可能超出合理范围 [2000, 5000]mm`);
      }
    }

    // 开孔检查
    if (params.openings && Array.isArray(params.openings)) {
      params.openings.forEach((opening, index) => {
        if (!opening.type || !['door', 'window'].includes(opening.type)) {
          errors.push(`开孔${index + 1}的类型必须是 door 或 window`);
        }
        if (!opening.X_start || !opening.W_open || !opening.Z_bottom || !opening.H_open) {
          errors.push(`开孔${index + 1}缺少必需参数`);
        }
      });
    }
  }

  /**
   * 验证杆件配置
   */
  validateMemberConfigs(template, errors) {
    if (!template.member_configs) return;

    for (const [memberType, config] of Object.entries(template.member_configs)) {
      // 验证材料配置
      if (config.material_override && typeof config.material_override !== 'string') {
        errors.push(`${memberType}.material_override 必须是字符串`);
      }

      // 验证截面配置
      if (config.profile_override) {
        if (!config.profile_override.kind) {
          errors.push(`${memberType}.profile_override.kind 不能为空`);
        }

        if (!['RECT', 'C', 'U', 'L', 'TUBE', 'SOLID'].includes(config.profile_override.kind)) {
          errors.push(`${memberType}.profile_override.kind 必须是有效的截面类型`);
        }

        if (!config.profile_override.params || typeof config.profile_override.params !== 'object') {
          errors.push(`${memberType}.profile_override.params 必须是对象`);
        } else {
          // 验证C/U型钢参数
          if (['C', 'U'].includes(config.profile_override.kind)) {
            if (!config.profile_override.params.depth) {
              errors.push(`${memberType}.profile_override.params.depth 不能为空`);
            }
            if (!config.profile_override.params.width) {
              errors.push(`${memberType}.profile_override.params.width 不能为空`);
            }
            if (!config.profile_override.params.thickness) {
              errors.push(`${memberType}.profile_override.params.thickness 不能为空`);
            }
          }
        }
      }

      // 验证连接规则配置
      if (config.connection_rule_override) {
        if (typeof config.connection_rule_override !== 'object') {
          errors.push(`${memberType}.connection_rule_override 必须是对象`);
        } else {
          if (config.connection_rule_override.alignment) {
            if (!['start', 'center', 'end'].includes(config.connection_rule_override.alignment)) {
              errors.push(`${memberType}.connection_rule_override.alignment 必须是 'start', 'center' 或 'end'`);
            }
          }

          if (config.connection_rule_override.rotation_deg !== undefined) {
            if (typeof config.connection_rule_override.rotation_deg !== 'number') {
              errors.push(`${memberType}.connection_rule_override.rotation_deg 必须是数字`);
            }
          }
        }
      }
    }
  }

  /**
   * 快速验证模板（只检查关键字段）
   */
  quickValidateTemplate(template) {
    return template &&
           template.template_id &&
           template.metadata &&
           template.metadata.name &&
           template.layout_config &&
           template.member_configs;
  }

  /**
   * 获取模板摘要信息
   */
  getTemplateSummary(template) {
    return {
      id: template.template_id,
      name: template.metadata?.name || '未命名模板',
      description: template.metadata?.description || '',
      structureType: template.layout_config?.structure_type || 'unknown',
      type: template.layout_config?.type || 'unknown',
      memberCount: Object.keys(template.member_configs || {}).length,
      version: template.metadata?.version || 'unknown',
      createdDate: template.metadata?.createdDate || ''
    };
  }

  /**
   * 获取支持的结构类型
   */
  getSupportedStructureTypes() {
    return [
      { id: 'truss', name: '桁架结构', display_name: '桁架' },
      { id: 'wall', name: '墙体结构', display_name: '墙体' }
    ];
  }

  /**
   * 获取结构类型配置
   */
  getStructureTypeConfig(structureType) {
    // 返回基本的结构类型信息
    if (structureType === 'truss') {
      return {
        name: '桁架结构',
        required_members: ['TOP_CHORD', 'BOTTOM_CHORD', 'WEB_DIAGONAL'],
        optional_members: ['VERTICAL_POST'],
        required_params: ['span', 'numPanels'],
        optional_params: ['height1', 'height2', 'overhang']
      };
    } else if (structureType === 'wall') {
      return {
        name: '墙体结构',
        required_members: ['BOTTOM_TRACK', 'TOP_TRACK', 'FIELD_STUD'],
        optional_members: ['JAMB_STUD', 'HEADER', 'SILL'],
        required_params: ['width', 'height'],
        optional_params: ['studSpacing', 'openingStudSpacing', 'openings']
      };
    }
    return null;
  }

  /**
   * 验证模板实例化参数
   */
  async validateTemplateInstance(template, instanceParams) {
    const errors = [];
    const required = template.instantiation_params?.required || [];

    // 检查必需参数
    for (const param of required) {
      if (!instanceParams[param] && !template.layout_params[param]) {
        errors.push(`缺少必需参数: ${param}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 清除验证缓存
   */
  clearCache() {
    this.cache.clear();
  }

  /**
   * 生成缓存键
   */
  generateCacheKey(template) {
    return JSON.stringify({
      id: template.template_id,
      structureType: template.layout_config?.structure_type,
      paramCount: Object.keys(template.layout_params || {}).length,
      memberCount: Object.keys(template.member_configs || {}).length
    });
  }
}

// 创建默认验证器实例
export const defaultValidator = new SimpleValidator();

// 导出兼容性函数（保持向后兼容）
export async function validateTemplate(template) {
  return await defaultValidator.validateTemplate(template);
}

export function quickValidateTemplate(template) {
  return defaultValidator.quickValidateTemplate(template);
}

export function getTemplateSummary(template) {
  return defaultValidator.getTemplateSummary(template);
}