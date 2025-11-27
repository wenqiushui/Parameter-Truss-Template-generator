import { getDefaultCategories, getMemberTypeConfigs, getStrategyConfigs } from '../config/categories.js';
import { configLoader } from '../config/configLoader.js';

/**
 * 创建默认模板数据结构 - 新版本基于四层架构
 * @param {Object} params - 模板参数
 * @returns {Object} 模板对象
 */
export async function createDefaultTemplate(params) {
  // 参数验证和默认值
  if (!params || typeof params !== 'object') {
    throw new Error('createDefaultTemplate: params must be an object');
  }

  const structureType = params.structureType;
  if (!structureType || (structureType !== 'truss' && structureType !== 'wall')) {
    throw new Error(`createDefaultTemplate: invalid structureType "${structureType}". Must be "truss" or "wall".`);
  }

  // 等待配置加载完成
  await configLoader.waitForLoad();
  configLoader.setStructureType(structureType);

  const template = {
    template_id: generateTemplateId(structureType),
    metadata: {
      name: `默认${structureType === 'truss' ? '桁架' : '墙体'}模板`,
      description: `基于四层架构的默认${structureType === 'truss' ? '桁架' : '墙架'}模板`,
      version: "2.0",
      createdDate: new Date().toISOString(),
      author: "System",
      tags: [structureType, "default"]
    },
    layout_config: {},
    layout_params: {},
    member_configs: {},
    instantiation_params: {
      required: structureType === 'truss' ? ["span"] : ["width", "height"],
      optional: {}
    },
    validation_rules: {},
    output_config: {
      ifc_version: "IFC4",
      svg_annotations: true,
      member_list_format: "detailed"
    }
  };

  if (structureType === 'truss') {
    template.layout_config = {
      structure_type: "truss",
      type: params.trussType || 'warren',
      type_strategy: params.typeStrategy || 'warren',
      connection_strategy: params.connectionStrategy || 'standard'
    };

    template.layout_params = {
      span: params.span || 7000,
      height1: params.height1 || 1000,
      height2: params.height2 || 1000,
      numPanels: params.numPanels || 12
    };

    template.instantiation_params.optional = {
      height: "auto",
      numPanels: "auto",
      material_grade: "S280"
    };

    template.validation_rules = {
      aspect_ratio_range: [8.0, 15.0],
      panel_length_range: [500, 1500],
      member_length_checks: true
    };

  } else if (structureType === 'wall') {
    template.layout_config = {
      structure_type: "wall",
      type_strategy: params.typeStrategy || 'standard_frame',
      connection_strategy: params.connectionStrategy || 'standard_cfs'
    };

    template.layout_params = {
      width: params.wallWidth || 6000,
      height: params.wallHeight || 3000,
      studSpacing: params.studSpacing || 406,
      openingStudSpacing: params.openingStudSpacing || 203,
      openings: params.openings || [
        { "X_start": 1500, "W_open": 1200, "Z_bottom": 800, "H_open": 1500, "type": "window" },
        { "X_start": 4500, "W_open": 900,  "Z_bottom": 0,   "H_open": 2100, "type": "door" }
      ]
    };

    template.instantiation_params.optional = {
      openingStudSpacing: 300,
      material_grade: "S280"
    };

    template.validation_rules = {
      stud_spacing_range: [300, 600],
      wall_height_range: [2000, 5000],
      opening_checks: true
    };
  }

  // 获取杆件类型配置并设置默认的member_configs
  const memberTypeConfigs = configLoader.getMemberTypes();
  template.member_configs = {};

  for (const [memberType, typeConfig] of Object.entries(memberTypeConfigs)) {
    // 创建包含完整连接参数的配置
    const connectionRuleConfig = {
      alignment: "center",  // 默认中点对齐
      start_anchor: "WebCenter",
      end_anchor: "WebCenter",
      rotation_deg: 0
    };

    template.member_configs[memberType] = {
      profile_override: typeConfig.default_profile,
      material_override: typeConfig.default_material,
      connection_rule_override: connectionRuleConfig
    };
  }

  return template;
}

/**
 * 生成模板ID
 */
function generateTemplateId(structureType) {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  return `${structureType}_default_${timestamp}_${random}`;
}

/**
 * 创建模板引用（用于模板复用）
 * @param {string} templateId - 引用的模板ID
 * @param {Object} overrides - 覆盖参数
 * @returns {Object} 模板引用对象
 */
export function createTemplateReference(templateId, overrides = {}) {
  return {
    template_ref: templateId,
    overrides: overrides,
    createdDate: new Date().toISOString()
  };
}

/**
 * 从模板实例化结构参数
 * @param {Object} template - 模板对象
 * @param {Object} instanceParams - 实例化参数
 * @returns {Object} 实例化参数
 */
export function instantiateFromTemplate(template, instanceParams = {}) {
  // 合并布局参数
  const layoutParams = { ...template.layout_params };

  // 应用实例化参数
  if (instanceParams.layout_params) {
    Object.assign(layoutParams, instanceParams.layout_params);
  }

  // 应用member_configs覆盖
  const memberConfigs = { ...template.member_configs };
  if (instanceParams.member_configs) {
    for (const [memberType, config] of Object.entries(instanceParams.member_configs)) {
      if (memberConfigs[memberType]) {
        memberConfigs[memberType] = { ...memberConfigs[memberType], ...config };
      }
    }
  }

  return {
    layout_config: template.layout_config,
    layout_params: layoutParams,
    member_configs: memberConfigs,
    output_config: template.output_config,
    validation_rules: template.validation_rules
  };
}

/**
 * 验证模板实例化参数
 * @param {Object} template - 模板对象
 * @param {Object} instanceParams - 实例化参数
 * @returns {Object} 验证结果 {valid: boolean, errors: Array}
 */
export function validateTemplateInstance(template, instanceParams) {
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
    const rules = template.validation_rules;
    const params = instanceParams.layout_params;

    // 跨高比检查（桁架）
    if (rules.aspect_ratio_range && params.span && params.height1) {
      const aspectRatio = params.span / params.height1;
      const [min, max] = rules.aspect_ratio_range;
      if (aspectRatio < min || aspectRatio > max) {
        errors.push(`跨高比 ${aspectRatio.toFixed(1)} 超出范围 [${min}, ${max}]`);
      }
    }

    // 面长检查（桁架）
    if (rules.panel_length_range && params.span && params.numPanels) {
      const panelLength = params.span / params.numPanels;
      const [min, max] = rules.panel_length_range;
      if (panelLength < min || panelLength > max) {
        errors.push(`面长 ${panelLength.toFixed(0)}mm 超出范围 [${min}, ${max}]mm`);
      }
    }

    // 立柱间距检查（墙）
    if (rules.stud_spacing_range && params.studSpacing) {
      const [min, max] = rules.stud_spacing_range;
      if (params.studSpacing < min || params.studSpacing > max) {
        errors.push(`立柱间距 ${params.studSpacing}mm 超出范围 [${min}, ${max}]mm`);
      }
    }

    // 墙高检查（墙）
    if (rules.wall_height_range && params.height) {
      const [min, max] = rules.wall_height_range;
      if (params.height < min || params.height > max) {
        errors.push(`墙高 ${params.height}mm 超出范围 [${min}, ${max}]mm`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors: errors
  };
}

/**
 * 从编辑任务界面获取当前参数 - 新版本基于四层架构
 * @returns {Promise<Object>} 编辑参数对象
 */
export async function getCurrentEditParameters() {
  console.log('开始获取编辑参数...');

  // 等待配置加载完成
  await configLoader.waitForLoad();

  // 检查结构类型元素是否存在
  const structureTypeEl = document.getElementById('editStructureType');
  if (!structureTypeEl) {
    console.error('找不到结构类型元素: editStructureType');
    return null;
  }

  const structureType = structureTypeEl.value;
  console.log('结构类型:', structureType);

  configLoader.setStructureType(structureType);

  let params = {
    structureType,
    layout_config: {
      structure_type: structureType
    },
    layout_params: {},
    member_configs: {}
  };

  try {
    if (structureType === 'truss') {
      // 获取桁架类型
      const trussTypeEl = document.getElementById('editTrussType');
      if (trussTypeEl) {
        params.layout_config.type = trussTypeEl.value;
      } else {
        console.error('找不到桁架类型元素: editTrussType');
        return null;
      }

      // 获取策略选择
      const typeStrategyEl = document.getElementById('editTypeStrategySelect');
      if (typeStrategyEl) {
        params.layout_config.type_strategy = typeStrategyEl.value;
      }

      const connectionStrategyEl = document.getElementById('editConnectionStrategySelect');
      if (connectionStrategyEl) {
        params.layout_config.connection_strategy = connectionStrategyEl.value;
      }

      // 获取布局参数
      const spanEl = document.getElementById('editSpan');
      if (spanEl) {
        params.layout_params.span = parseFloat(spanEl.value);
        if (isNaN(params.layout_params.span)) {
          console.error('跨度值无效:', spanEl.value);
          return null;
        }
      } else {
        console.error('找不到跨度元素: editSpan');
        return null;
      }

      const height1El = document.getElementById('editHeight1');
      if (height1El) {
        params.layout_params.height1 = parseFloat(height1El.value);
        if (isNaN(params.layout_params.height1)) {
          console.error('高度1值无效:', height1El.value);
          return null;
        }
      } else {
        console.error('找不到高度1元素: editHeight1');
        return null;
      }

      const height2El = document.getElementById('editHeight2');
      if (height2El) {
        params.layout_params.height2 = parseFloat(height2El.value);
        if (isNaN(params.layout_params.height2)) {
          console.error('高度2值无效:', height2El.value);
          return null;
        }
      } else {
        console.error('找不到高度2元素: editHeight2');
        return null;
      }

      const numPanelsEl = document.getElementById('editNumPanels');
      if (numPanelsEl) {
        params.layout_params.numPanels = parseInt(numPanelsEl.value);
        if (isNaN(params.layout_params.numPanels)) {
          console.error('面板数值无效:', numPanelsEl.value);
          return null;
        }
      } else {
        console.error('找不到面板数元素: editNumPanels');
        return null;
      }

    } else if (structureType === 'wall') {
      // 获取策略选择
      const typeStrategyEl = document.getElementById('editTypeStrategySelect');
      if (typeStrategyEl) {
        params.layout_config.type_strategy = typeStrategyEl.value;
      }

      const connectionStrategyEl = document.getElementById('editConnectionStrategySelect');
      if (connectionStrategyEl) {
        params.layout_config.connection_strategy = connectionStrategyEl.value;
      }

      // 获取墙体宽度
      const wallWidthEl = document.getElementById('editWallWidth');
      if (wallWidthEl) {
        params.layout_params.width = parseFloat(wallWidthEl.value);
        if (isNaN(params.layout_params.width)) {
          console.error('墙体宽度值无效:', wallWidthEl.value);
          return null;
        }
      } else {
        console.error('找不到墙体宽度元素: editWallWidth');
        return null;
      }

      // 获取墙体高度
      const wallHeightEl = document.getElementById('editWallHeight');
      if (wallHeightEl) {
        params.layout_params.height = parseFloat(wallHeightEl.value);
        if (isNaN(params.layout_params.height)) {
          console.error('墙体高度值无效:', wallHeightEl.value);
          return null;
        }
      } else {
        console.error('找不到墙体高度元素: editWallHeight');
        return null;
      }

      // 获取立柱间距
      const studSpacingEl = document.getElementById('editStudSpacing');
      if (studSpacingEl) {
        params.layout_params.studSpacing = parseFloat(studSpacingEl.value);
        if (isNaN(params.layout_params.studSpacing)) {
          console.error('立柱间距值无效:', studSpacingEl.value);
          return null;
        }
      } else {
        console.error('找不到立柱间距元素: editStudSpacing');
        return null;
      }

      // 获取开孔处立柱间距
      const openingStudSpacingEl = document.getElementById('editOpeningStudSpacing');
      if (openingStudSpacingEl) {
        params.layout_params.openingStudSpacing = parseFloat(openingStudSpacingEl.value);
        if (isNaN(params.layout_params.openingStudSpacing)) {
          console.error('开孔处立柱间距值无效:', openingStudSpacingEl.value);
          return null;
        }
      }

      // 获取开孔JSON
      const openingsEl = document.getElementById('editOpeningsJson');
      if (openingsEl) {
        try {
          params.layout_params.openings = JSON.parse(openingsEl.value);
        } catch (e) {
          console.error('解析开孔JSON失败:', e);
          console.error('开孔JSON内容:', openingsEl.value);
          params.layout_params.openings = [];
        }
      }
    }

    // 获取所有杆件类型的配置参数
    const memberTypeConfigs = configLoader.getMemberTypes();

    // 获取当前的 state
    const { getState } = await import('../controllers/structureController.js');
    const state = getState();

    for (const [memberType, typeConfig] of Object.entries(memberTypeConfigs)) {
      let memberConfig;

      // 优先使用已保存的 categoryConfigs，如果没有则从UI获取
      if (state.categoryConfigs && state.categoryConfigs[memberType]) {
        const categoryConfig = state.categoryConfigs[memberType];
        console.log(`使用已保存的类别配置 ${memberType}:`, categoryConfig);

        // 将categoryConfigs格式转换为member_configs格式
        memberConfig = {
          profile_override: {
            kind: typeConfig.default_profile.kind,
            params: {
              depth: categoryConfig.H,
              width: categoryConfig.B,
              thickness: categoryConfig.T,
              lip_length: categoryConfig.L
            }
          },
          material_override: categoryConfig.material || typeConfig.default_material,
          connection_rule_override: {
            alignment: categoryConfig.alignment || "center",
            start_anchor: categoryConfig.piercePointKey || "WebCenter",
            end_anchor: categoryConfig.piercePointKey || "WebCenter",
            rotation_deg: categoryConfig.rotationDeg || 0
          }
        };
      } else {
        // 如果没有保存的配置，从UI界面获取
        memberConfig = {
          profile_override: null,
          material_override: typeConfig.default_material,
          connection_rule_override: null
        };

        // 从界面获取截面参数覆盖
        const profileInputs = document.querySelectorAll(`[data-member-type="${memberType}"][data-param]`);
        if (profileInputs.length > 0) {
          memberConfig.profile_override = {
            kind: typeConfig.default_profile.kind,
            params: { ...typeConfig.default_profile.params }
          };

          profileInputs.forEach(input => {
            const param = input.dataset.param;
            const value = parseFloat(input.value);
            if (!isNaN(value)) {
              memberConfig.profile_override.params[param] = value;
            }
          });
        }

        // 获取材料覆盖
        const materialSelect = document.querySelector(`[data-member-type="${memberType}"][data-config="material"]`);
        if (materialSelect) {
          memberConfig.material_override = materialSelect.value;
        }

        // 获取连接规则覆盖 - 始终创建完整的连接配置
        const connectionSelect = document.querySelector(`[data-member-type="${memberType}"][data-config="connection_rule"]`);
        const startAnchorSelect = document.querySelector(`[data-member-type="${memberType}"][data-config="start_anchor"]`);
        const endAnchorSelect = document.querySelector(`[data-member-type="${memberType}"][data-config="end_anchor"]`);
        const alignmentRadio = document.querySelector(`input[name="${memberType}_alignment"]:checked`);
        const rotationInput = document.querySelector(`[data-member-type="${memberType}"][data-config="rotation_deg"]`);

        // 创建包含所有连接参数的完整配置
        const connectionRuleConfig = {
          alignment: alignmentRadio ? alignmentRadio.value : "center",
          start_anchor: startAnchorSelect ? startAnchorSelect.value : "WebCenter",
          end_anchor: endAnchorSelect ? endAnchorSelect.value : "WebCenter",
          rotation_deg: rotationInput ? parseFloat(rotationInput.value) || 0 : 0
        };

        // 如果用户选择了特定的连接规则，保留它
        if (connectionSelect && connectionSelect.value) {
          connectionRuleConfig.rule = connectionSelect.value;
        }

        memberConfig.connection_rule_override = connectionRuleConfig;
      }

      // 始终添加配置，确保不丢失任何杆件类型
      params.member_configs[memberType] = memberConfig;
      console.log(`最终配置 ${memberType}:`, memberConfig);
    }
    
    // 添加兼容性支持：同时保留新架构格式和旧格式的直接访问
    if (structureType === 'truss') {
      // 桁架参数的兼容性映射
      params.trussType = params.layout_config.type || 'warren';
      params.span = params.layout_params.span || 7000;
      params.height1 = params.layout_params.height1 || 1000;
      params.height2 = params.layout_params.height2 || 1000;
      params.numPanels = params.layout_params.numPanels || 12;
    } else if (structureType === 'wall') {
      // 墙体参数的兼容性映射
      params.wallWidth = params.layout_params.width || 6000;
      params.wallHeight = params.layout_params.height || 3000;
      params.studSpacing = params.layout_params.studSpacing || 406;
      params.openingStudSpacing = params.layout_params.openingStudSpacing || 203;
      params.openings = params.layout_params.openings || [
        { "X_start": 1500, "W_open": 1200, "Z_bottom": 800, "H_open": 1500, "type": "window" },
        { "X_start": 4500, "W_open": 900,  "Z_bottom": 0,   "H_open": 2100, "type": "door" }
      ];
    }

    console.log('获取到的参数:', params);
    return params;
  } catch (error) {
    console.error('获取编辑参数时发生错误:', error);
    return null;
  }
}