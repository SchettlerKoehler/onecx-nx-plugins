import { parse, stringify } from 'yaml';
export const COMMENT_KEY = '~comment~';

/**
 * This utility can be used to adapt OpenAPI YAML Files
 * It provides a builder-like interface to interact and bases
 * on the YAML library to parse / stringify.
 * When you want to add a comment to your JSON, you can do so by using an
 * object with the COMMENT_KEY as key. Though be aware, once this utility
 * parses the OpenAPI again, all previous comments will be lost (as JSON
 * does not have comments).
 */
export class OpenAPIUtil {
  private yamlContent: object;

  constructor(yamlContent: string) {
    this.yamlContent = parse(yamlContent);
  }

  /**
   * Quick access to the servers section of the YAML
   * @returns interface to add items to the section
   */
  servers(): OpenAPIArraySectionUtil {
    return this.list('servers');
  }

  /**
   * Quick access to the tags section of the YAML
   * @returns interface to add items to the section
   */
  tags(): OpenAPIArraySectionUtil {
    return this.list('tags');
  }

  /**
   * Quick access to the paths section of the YAML
   * @returns interface to set items of the section
   */
  paths(): OpenAPIObjectSectionUtil {
    this.yamlContent['paths'] ||= {};
    return new OpenAPIObjectSectionUtil(this, this.yamlContent['paths']);
  }

  /**
   * Quick access to the schemas section of the YAML
   * @returns interface to set items of the section
   */
  schemas(): OpenAPIObjectSectionUtil {
    this.yamlContent['components'] ||= {};
    this.yamlContent['components']['schemas'] ||= {};
    return new OpenAPIObjectSectionUtil(
      this,
      this.yamlContent['components']['schemas']
    );
  }

  private list(key: string): OpenAPIArraySectionUtil {
    this.yamlContent[key] ||= [];
    return new OpenAPIArraySectionUtil(this, this.yamlContent[key]);
  }

  finalize(): string {
    let asString = stringify(this.yamlContent, {
      lineWidth: 0,
    });
    // Replace comments
    asString = asString.replaceAll(`~comment~:`, '#');
    return asString;
  }
}

export interface ObjectSetOptions {
  /** `extend` merges into an existing entry; without it the entry is kept. */
  existStrategy: 'extend';
}

export class OpenAPIObjectSectionUtil {
  private readonly util: OpenAPIUtil;
  private sectionContent: object;

  constructor(util: OpenAPIUtil, sectionContent: object) {
    this.util = util;
    this.sectionContent = sectionContent;
  }

  /**
   * Sets an entry of this section content
   * @param key key of the entry object
   * @param value value of the entry object
   * @param options what to do with an existing entry
   * @returns
   */
  set(key: string, value: object, options?: ObjectSetOptions) {
    if (this.sectionContent[key] == null) {
      this.sectionContent[key] = value;
    } else if (options) {
      this.sectionContent[key] = { ...this.sectionContent[key], ...value };
    }
    return this;
  }

  /**
   * Return to util interface
   * @returns initial util interface
   */
  done() {
    return this.util;
  }
}

export class OpenAPIArraySectionUtil {
  private readonly util: OpenAPIUtil;
  private sectionContent: unknown[];

  constructor(util: OpenAPIUtil, sectionContent: unknown[]) {
    this.util = util;
    this.sectionContent = sectionContent;
  }

  /**
   * Add a new item to the section, unless one of that name exists
   * @param key name of the item
   * @param value the item
   * @returns this util
   */
  add(key: string, value: unknown) {
    const exists = this.sectionContent.some(
      (item) => (item as Record<string, unknown>)['name'] === key
    );
    if (!exists) {
      this.sectionContent.push(value);
    }
    return this;
  }

  /**
   * Return to util interface
   * @returns initial util interface
   */
  done() {
    return this.util;
  }
}
