/**
 * 模板控制器 - 管理模板加载和管理
 * 基于新插件架构的模板控制器
 */

/**
 * 模板控制器类
 */
export class TemplateController {
  constructor(pluginManager, uiManager) {
    this.pluginManager = pluginManager;
    this.uiManager = uiManager;
    this.templateValidator = null;
    this.currentTemplate = null;
  }

  /**
   * 初始化控制器
   */
  async initialize() {
    console.log('📋 初始化模板控制器（简化版本）...');

    // 简化版本 - 不依赖插件管理器
    if (this.pluginManager) {
      this.templateValidator = this.pluginManager.getPlugin('TemplateValidator');
    } else {
      this.templateValidator = null;
      console.log('插件管理器未提供，使用简化模式');
    }

    console.log('✅ 模板控制器初始化完成（简化版本）');
  }

  /**
   * 从文件加载模板
   */
  async loadTemplateFromFile(file) {
    try {
      console.log(`📁 加载模板文件: ${file.name}`);

      // 读取文件内容
      const content = await this.readFileAsText(file);
      const templateData = JSON.parse(content);

      // 验证模板 - 简化版本
      let validation = { valid: true, errors: [] };
      if (this.templateValidator) {
        validation = await this.templateValidator.validateTemplate(templateData);
      } else {
        // 基本验证
        if (!templateData.template_id || !templateData.layout_config) {
          validation = {
            valid: false,
            errors: ['缺少必需字段: template_id 或 layout_config']
          };
        }
      }

      if (!validation.valid) {
        return {
          success: false,
          error: `模板验证失败: ${validation.errors.join(', ')}`
        };
      }

      // 保存模板
      this.currentTemplate = templateData;

      // 更新UI
      this.updateUIWithTemplate(templateData);

      console.log('✅ 模板加载成功');

      return {
        success: true,
        template: templateData,
        summary: this.templateValidator.getTemplateSummary(templateData)
      };

    } catch (error) {
      console.error('模板加载失败:', error);
      return {
        success: false,
        error: `模板加载失败: ${error.message}`
      };
    }
  }

  /**
   * 读取文件为文本
   */
  readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('文件读取失败'));
      reader.readAsText(file);
    });
  }

  /**
   * 更新UI以反映模板内容
   */
  updateUIWithTemplate(template) {
    try {
      // 设置结构类型
      const structureType = template.layout_config?.structure_type;
      if (structureType) {
        const structureTypeSelect = document.getElementById('generateStructureType');
        if (structureTypeSelect) {
          structureTypeSelect.value = structureType;
        }
      }

      // 更新参数显示
      this.updateParameterDisplay(template);

      // 更新模板信息显示
      this.updateTemplateInfo(template);

      console.log('✅ UI已更新以反映模板内容');

    } catch (error) {
      console.error('UI更新失败:', error);
    }
  }

  /**
   * 更新参数显示
   */
  updateParameterDisplay(template) {
    const params = template.layout_params || {};

    // 根据结构类型更新相应的参数字段
    if (template.layout_config?.structure_type === 'truss') {
      this.setUIValue('generateSpan', params.span || '');
      this.setUIValue('generateHeight1', params.height1 || '');
      this.setUIValue('generateHeight2', params.height2 || '');
      this.setUIValue('generateNumPanels', params.numPanels || '');
      this.setUIValue('generateTrussType', template.layout_config?.type || '');
    } else if (template.layout_config?.structure_type === 'wall') {
      this.setUIValue('generateWallWidth', params.width || '');
      this.setUIValue('generateWallHeight', params.height || '');
      this.setUIValue('generateStudSpacing', params.studSpacing || '');
      this.setUIValue('generateOpeningStudSpacing', params.openingStudSpacing || '');

      if (params.openings) {
        this.setUIValue('generateOpeningsJson', JSON.stringify(params.openings, null, 2));
      }
    }
  }

  /**
   * 更新模板信息显示
   */
  updateTemplateInfo(template) {
    // 更新模板名称
    const templateName = template.metadata?.name || '未命名模板';
    const nameElement = document.getElementById('loadedTemplateName');
    if (nameElement) {
      nameElement.textContent = templateName;
    }

    // 更新模板描述
    const description = template.metadata?.description || '';
    const descElement = document.getElementById('loadedTemplateDescription');
    if (descElement) {
      descElement.textContent = description;
    }

    // 更新模板统计
    const statsElement = document.getElementById('templateStats');
    if (statsElement) {
      const memberCount = Object.keys(template.member_configs || {}).length;
      const structureType = template.layout_config?.structure_type || 'unknown';
      statsElement.textContent = `${structureType} - ${memberCount}种杆件类型`;
    }
  }

  /**
   * 创建默认模板
   */
  async createDefaultTemplate(structureType, options = {}) {
    try {
      console.log(`🏗️ 创建默认${structureType}模板`);

      const template = {
        template_id: `${structureType}_default_${Date.now()}`,
        metadata: {
          name: options.name || `默认${structureType === 'truss' ? '桁架' : '墙体'}模板`,
          description: options.description || `基于四层架构的默认${structureType === 'truss' ? '桁架' : '墙架'}模板`,
          version: "2.0",
          createdDate: new Date().toISOString(),
          author: "System",
          tags: [structureType, "default"]
        },
        layout_config: {
          structure_type: structureType
        },
        layout_params: this.getDefaultLayoutParams(structureType, options),
        member_configs: await this.getDefaultMemberConfigs(structureType),
        instantiation_params: {
          required: structureType === 'truss' ? ["span"] : ["width", "height"],
          optional: {}
        },
        validation_rules: this.getDefaultValidationRules(structureType),
        output_config: {
          ifc_version: "IFC4",
          svg_annotations: true,
          member_list_format: "detailed"
        }
      };

      // 添加结构类型特定配置
      if (structureType === 'truss') {
        template.layout_config.type = options.trussType || 'warren';
        template.layout_config.type_strategy = options.typeStrategy || 'warren';
        template.layout_config.connection_strategy = options.connectionStrategy || 'standard';
      } else if (structureType === 'wall') {
        template.layout_config.type_strategy = options.typeStrategy || 'standard_frame';
        template.layout_config.connection_strategy = options.connectionStrategy || 'standard_cfs';
      }

      console.log('✅ 默认模板创建完成');
      return template;

    } catch (error) {
      console.error('默认模板创建失败:', error);
      throw error;
    }
  }

  /**
   * 获取默认布局参数
   */
  getDefaultLayoutParams(structureType, options = {}) {
    if (structureType === 'truss') {
      return {
        span: options.span || 8000,
        height1: options.height1 || 1200,
        height2: options.height2 || 1200,
        numPanels: options.numPanels || 16
      };
    } else if (structureType === 'wall') {
      return {
        width: options.width || 6000,
        height: options.height || 3000,
        studSpacing: options.studSpacing || 406,
        openingStudSpacing: options.openingStudSpacing || 203,
        openings: options.openings || [
          { X_start: 1500, W_open: 1200, Z_bottom: 800, H_open: 1500, type: "window" },
          { X_start: 4500, W_open: 900, Z_bottom: 0, H_open: 2100, type: "door" }
        ]
      };
    }
    return {};
  }

  /**
   * 获取默认杆件配置
   */
  async getDefaultMemberConfigs(structureType) {
    try {
      // 简化版本 - 不依赖插件管理器
      if (!this.pluginManager) {
        console.log('返回默认杆件配置（简化模式）');
        return this.getDefaultMemberConfigsSimple(structureType);
      }

      const configProvider = this.pluginManager.getPlugin('ConfigProvider');
      const memberTypeConfigs = await configProvider.getAllMemberTypeConfigs(structureType);

      const memberConfigs = {};

      for (const [memberType, typeConfig] of Object.entries(memberTypeConfigs)) {
        memberConfigs[memberType] = {
          profile_override: typeConfig.default_profile,
          material_override: typeConfig.default_material,
          connection_rule_override: {
            alignment: "center",
            start_anchor: "WebCenter",
            end_anchor: "WebCenter",
            rotation_deg: 0
          }
        };
      }

      return memberConfigs;

    } catch (error) {
      console.warn('获取默认杆件配置失败:', error);
      return this.getFallbackMemberConfigs(structureType);
    }
  }

  /**
   * 获取备用杆件配置
   */
  getFallbackMemberConfigs(structureType) {
    if (structureType === 'truss') {
      return {
        TOP_CHORD: {
          profile_override: { kind: "C", params: { depth: 150, width: 50, thickness: 2.0, lip_length: 20 } },
          material_override: "S280",
          connection_rule_override: { alignment: "center", start_anchor: "WebCenter", end_anchor: "WebCenter", rotation_deg: 0 }
        },
        BOTTOM_CHORD: {
          profile_override: { kind: "C", params: { depth: 150, width: 50, thickness: 2.0, lip_length: 20 } },
          material_override: "S280",
          connection_rule_override: { alignment: "center", start_anchor: "WebCenter", end_anchor: "WebCenter", rotation_deg: 0 }
        },
        WEB_DIAGONAL: {
          profile_override: { kind: "C", params: { depth: 120, width: 40, thickness: 2.0, lip_length: 15 } },
          material_override: "S280",
          connection_rule_override: { alignment: "center", start_anchor: "WebCenter", end_anchor: "WebCenter", rotation_deg: 0 }
        }
      };
    } else if (structureType === 'wall') {
      return {
        BOTTOM_TRACK: {
          profile_override: { kind: "U", params: { depth: 150, width: 50, thickness: 2.0 } },
          material_override: "G300",
          connection_rule_override: { alignment: "center", start_anchor: "WebCenter", end_anchor: "WebCenter", rotation_deg: 0 }
        },
        TOP_TRACK: {
          profile_override: { kind: "U", params: { depth: 150, width: 50, thickness: 2.0 } },
          material_override: "G300",
          connection_rule_override: { alignment: "center", start_anchor: "WebCenter", end_anchor: "WebCenter", rotation_deg: 0 }
        },
        FIELD_STUD: {
          profile_override: { kind: "C", params: { depth: 100, width: 40, thickness: 1.5, lip_length: 15 } },
          material_override: "G300",
          connection_rule_override: { alignment: "center", start_anchor: "WebCenter", end_anchor: "WebCenter", rotation_deg: 90 }
        }
      };
    }
    return {};
  }

  /**
   * 获取默认验证规则
   */
  getDefaultValidationRules(structureType) {
    if (structureType === 'truss') {
      return {
        aspect_ratio_range: [8.0, 15.0],
        panel_length_range: [500, 1500],
        member_length_checks: true
      };
    } else if (structureType === 'wall') {
      return {
        stud_spacing_range: [300, 600],
        wall_height_range: [2000, 5000],
        opening_checks: true
      };
    }
    return {};
  }

  /**
   * 从当前UI参数创建模板
   */
  async createTemplateFromUI() {
    try {
      const structureType = this.getUIValue('generateStructureType') || 'truss';
      const options = {};

      // 收集参数
      if (structureType === 'truss') {
        options.span = parseFloat(this.getUIValue('generateSpan')) || 8000;
        options.height1 = parseFloat(this.getUIValue('generateHeight1')) || 1200;
        options.height2 = parseFloat(this.getUIValue('generateHeight2')) || 1200;
        options.numPanels = parseInt(this.getUIValue('generateNumPanels')) || 16;
        options.trussType = this.getUIValue('generateTrussType') || 'warren';
      } else if (structureType === 'wall') {
        options.width = parseFloat(this.getUIValue('generateWallWidth')) || 6000;
        options.height = parseFloat(this.getUIValue('generateWallHeight')) || 3000;
        options.studSpacing = parseFloat(this.getUIValue('generateStudSpacing')) || 406;
        options.openingStudSpacing = parseFloat(this.getUIValue('generateOpeningStudSpacing')) || 203;

        try {
          const openingsJson = this.getUIValue('generateOpeningsJson');
          options.openings = openingsJson ? JSON.parse(openingsJson) : [];
        } catch (error) {
          console.warn('开孔JSON解析失败:', error);
          options.openings = [];
        }
      }

      // 添加模板信息
      options.name = this.getUIValue('generateTemplateName') || `${structureType}模板`;
      options.description = this.getUIValue('generateTemplateDescription') || '';

      const template = await this.createDefaultTemplate(structureType, options);
      this.currentTemplate = template;

      return {
        success: true,
        template: template
      };

    } catch (error) {
      console.error('从UI创建模板失败:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * 获取当前模板
   */
  getCurrentTemplate() {
    return this.currentTemplate;
  }

  /**
   * 清除当前模板
   */
  clearCurrentTemplate() {
    this.currentTemplate = null;
    this.clearTemplateInfo();
  }

  /**
   * 清除模板信息显示
   */
  clearTemplateInfo() {
    const nameElement = document.getElementById('loadedTemplateName');
    if (nameElement) {
      nameElement.textContent = '';
    }

    const descElement = document.getElementById('loadedTemplateDescription');
    if (descElement) {
      descElement.textContent = '';
    }

    const statsElement = document.getElementById('templateStats');
    if (statsElement) {
      statsElement.textContent = '';
    }
  }

  /**
   * 标签页激活时调用
   */
  onTabActivated() {
    console.log('生成任务标签页已激活');
    // 可以在这里执行标签页激活时的特定逻辑
  }

  /**
   * 设置UI值
   */
  setUIValue(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
      element.value = value;
    }
  }

  /**
   * 获取UI值
   */
  getUIValue(elementId) {
    const element = document.getElementById(elementId);
    return element ? element.value : null;
  }

  /**
   * 获取控制器状态
   */
  getStatus() {
    return {
      hasCurrentTemplate: !!this.currentTemplate,
      templateValidator: !!this.templateValidator,
      currentTemplateId: this.currentTemplate?.template_id || null
    };
  }

  /**
   * 获取简化版默认杆件配置
   */
  getDefaultMemberConfigsSimple(structureType) {
    if (structureType === 'truss') {
      return {
        TOP_CHORD: {
          profile_override: { kind: "C", params: { depth: 150, width: 50, thickness: 2.0, lip_length: 20 } },
          material_override: "S280",
          connection_rule_override: { alignment: "center", start_anchor: "WebCenter", end_anchor: "WebCenter", rotation_deg: 0 }
        },
        BOTTOM_CHORD: {
          profile_override: { kind: "C", params: { depth: 150, width: 50, thickness: 2.0, lip_length: 20 } },
          material_override: "S280",
          connection_rule_override: { alignment: "center", start_anchor: "WebCenter", end_anchor: "WebCenter", rotation_deg: 0 }
        },
        WEB_DIAGONAL: {
          profile_override: { kind: "C", params: { depth: 120, width: 40, thickness: 2.0, lip_length: 15 } },
          material_override: "S280",
          connection_rule_override: { alignment: "center", start_anchor: "WebCenter", end_anchor: "WebCenter", rotation_deg: 45 }
        }
      };
    } else if (structureType === 'wall') {
      return {
        BOTTOM_TRACK: {
          profile_override: { kind: "U", params: { depth: 150, width: 50, thickness: 2.0, lip_length: 20 } },
          material_override: "G300",
          connection_rule_override: { alignment: "start", start_anchor: "web_back_center", end_anchor: "web_back_center", rotation_deg: 90 }
        },
        TOP_TRACK: {
          profile_override: { kind: "U", params: { depth: 150, width: 50, thickness: 2.0, lip_length: 20 } },
          material_override: "G300",
          connection_rule_override: { alignment: "start", start_anchor: "web_back_center", end_anchor: "web_back_center", rotation_deg: 90 }
        },
        FIELD_STUD: {
          profile_override: { kind: "C", params: { depth: 100, width: 40, thickness: 1.5, lip_length: 15 } },
          material_override: "G300",
          connection_rule_override: { alignment: "center", start_anchor: "WebCenter", end_anchor: "WebCenter", rotation_deg: 90 }
        }
      };
    }
    return {};
  }

  /**
   * 销毁控制器
   */
  async destroy() {
    this.currentTemplate = null;
    this.templateValidator = null;
    console.log('✅ 模板控制器已销毁');
  }
}